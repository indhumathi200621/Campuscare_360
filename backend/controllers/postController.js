import { open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../config/db.js';
import { uploadsDirectory } from '../middleware/uploadMiddleware.js';

const postFields = {
  itemName: ['item_name', 160],
  category: ['category', 80],
  postType: ['post_type', 8],
  description: ['description', 4000],
  location: ['location', 200],
  itemDate: ['item_date', 10],
};

function readPostInput(body) {
  const values = {};
  for (const [field, [column, limit]] of Object.entries(postFields)) {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    if (!value || value.length > limit) return { error: `${field} is required and must be at most ${limit} characters.` };
    values[column] = value;
  }
  if (!['LOST', 'FOUND'].includes(values.post_type)) return { error: 'Post type must be LOST or FOUND.' };
  const parsedDate = new Date(`${values.item_date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.item_date) || Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== values.item_date) {
    return { error: 'Enter a valid item date.' };
  }
  return { values };
}

async function validateImageFile(file) {
  if (!file) return true;
  const handle = await open(file.path, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    const bytes = header.subarray(0, bytesRead);
    const valid = file.mimetype === 'image/jpeg'
      ? bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : file.mimetype === 'image/png'
        ? bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : file.mimetype === 'image/gif'
          ? bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))
          : file.mimetype === 'image/webp'
            ? bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
            : false;
    return valid;
  } finally {
    await handle.close();
  }
}

function toPost(row) {
  return {
    id: Number(row.id),
    itemName: row.item_name,
    category: row.category,
    postType: row.post_type,
    description: row.description,
    location: row.location,
    itemDate: row.item_date instanceof Date ? row.item_date.toISOString().slice(0, 10) : String(row.item_date).slice(0, 10),
    imageUrl: row.image_url,
    status: row.status,
    createdAt: row.created_at,
    createdBy: row.created_by_name || undefined,
  };
}

async function removeUploadedFile(filePath) {
  if (!filePath) return;
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(`${uploadsDirectory}${path.sep}`)) return;
  await unlink(resolved).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
}

export async function listPosts(req, res, next) {
  try {
    const values = [];
    const conditions = req.user?.role === 'admin' ? [] : ["p.status = 'PUBLISHED'"];
    if (['LOST', 'FOUND'].includes(req.query.type)) {
      values.push(req.query.type);
      conditions.push(`p.post_type = $${values.length}`);
    }
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      values.push(req.query.category.trim().slice(0, 80));
      conditions.push(`p.category = $${values.length}`);
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      values.push(`%${req.query.search.trim().slice(0, 100)}%`);
      conditions.push(`(p.item_name ILIKE $${values.length} OR p.location ILIKE $${values.length} OR p.category ILIKE $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT p.*, u.name AS created_by_name
       FROM posts p JOIN users u ON u.id = p.created_by
       ${where} ORDER BY p.created_at DESC`,
      values,
    );
    return res.json({ posts: result.rows.map(toPost) });
  } catch (error) {
    return next(error);
  }
}

export async function getPost(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT p.*, u.name AS created_by_name
       FROM posts p JOIN users u ON u.id = p.created_by
       WHERE p.id = $1 AND ($2::boolean OR p.status = 'PUBLISHED')`,
      [req.params.id, req.user?.role === 'admin'],
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Post not found.' });
    return res.json({ post: toPost(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function createPost(req, res, next) {
  const parsed = readPostInput(req.body);
  if (parsed.error) {
    if (req.file) await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: parsed.error });
  }
  if (!req.file) return res.status(400).json({ message: 'An item photo is required.' });
  if (req.body.status && !['DRAFT', 'PUBLISHED'].includes(req.body.status)) {
    await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: 'Post status must be DRAFT or PUBLISHED.' });
  }
  if (!(await validateImageFile(req.file))) {
    await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: 'The uploaded file is not a valid supported image.' });
  }

  try {
    const { values } = parsed;
    const status = req.body.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED';
    const result = await pool.query(
      `INSERT INTO posts (item_name, category, post_type, description, location, item_date, image_url, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        values.item_name, values.category, values.post_type, values.description, values.location,
        values.item_date, `/uploads/${req.file.filename}`, status, req.user.id,
      ],
    );
    return res.status(201).json({ message: 'Post created successfully.', post: toPost(result.rows[0]) });
  } catch (error) {
    await removeUploadedFile(req.file.path);
    return next(error);
  }
}

export async function updatePost(req, res, next) {
  const parsed = readPostInput(req.body);
  if (parsed.error) {
    if (req.file) await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: parsed.error });
  }
  if (req.body.status && !['DRAFT', 'PUBLISHED'].includes(req.body.status)) {
    if (req.file) await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: 'Post status must be DRAFT or PUBLISHED.' });
  }
  if (req.file && !(await validateImageFile(req.file))) {
    await removeUploadedFile(req.file.path);
    return res.status(400).json({ message: 'The uploaded file is not a valid supported image.' });
  }
  const client = await pool.connect();
  let oldImageUrl;
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT image_url FROM posts WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!existing.rowCount) {
      await client.query('ROLLBACK');
      if (req.file) await removeUploadedFile(req.file.path);
      return res.status(404).json({ message: 'Post not found.' });
    }
    oldImageUrl = existing.rows[0].image_url;
    if (!req.file && !oldImageUrl) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'An item photo is required.' });
    }
    const status = req.body.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED';
    const result = await client.query(
      `UPDATE posts SET item_name=$1, category=$2, post_type=$3, description=$4, location=$5,
       item_date=$6, image_url=$7, status=$8, updated_at=NOW()
       WHERE id=$9 RETURNING *`,
      [
        parsed.values.item_name, parsed.values.category, parsed.values.post_type, parsed.values.description,
        parsed.values.location, parsed.values.item_date, req.file ? `/uploads/${req.file.filename}` : oldImageUrl,
        status, req.params.id,
      ],
    );
    await client.query('COMMIT');
    if (req.file && oldImageUrl?.startsWith('/uploads/')) {
      try {
        await removeUploadedFile(path.join(uploadsDirectory, path.basename(oldImageUrl)));
      } catch (cleanupError) {
        console.error('Could not remove the replaced post image:', cleanupError);
      }
    }
    return res.json({ message: 'Post updated successfully.', post: toPost(result.rows[0]) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (req.file) await removeUploadedFile(req.file.path);
    return next(error);
  } finally {
    client.release();
  }
}

export async function deletePost(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM posts WHERE id = $1 RETURNING image_url', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Post not found.' });
    const imageUrl = result.rows[0].image_url;
    if (imageUrl?.startsWith('/uploads/')) {
      try {
        await removeUploadedFile(path.join(uploadsDirectory, path.basename(imageUrl)));
      } catch (cleanupError) {
        console.error('Could not remove the deleted post image:', cleanupError);
      }
    }
    return res.json({ message: 'Post deleted successfully.' });
  } catch (error) {
    return next(error);
  }
}
