import { pool } from '../config/db.js';

export async function dashboard(req, res, next) {
  try {
    const [counts, recentPosts, recentComments, recentMessages] = await Promise.all([
      pool.query(
        `SELECT
          COUNT(*) FILTER (WHERE role='student')::int AS students,
          COUNT(*) FILTER (WHERE role='staff')::int AS staff,
          (SELECT COUNT(*)::int FROM posts) AS posts,
          (SELECT COUNT(*)::int FROM posts WHERE post_type='LOST') AS lost,
          (SELECT COUNT(*)::int FROM posts WHERE post_type='FOUND') AS found,
          (SELECT COUNT(*)::int FROM comments) AS comments,
          (SELECT COUNT(*)::int FROM messages WHERE is_read=FALSE AND receiver_id=$1) AS unread_messages
         FROM users`,
        [req.user.id],
      ),
      pool.query(
        `SELECT p.id, p.item_name AS "itemName", p.post_type AS "postType", p.created_at AS "createdAt"
         FROM posts p ORDER BY p.created_at DESC LIMIT 5`,
      ),
      pool.query(
        `SELECT c.id, c.comment_text AS "commentText", c.created_at AS "createdAt",
         u.name, u.role, p.id AS "postId", p.item_name AS "itemName"
         FROM comments c JOIN users u ON u.id=c.user_id JOIN posts p ON p.id=c.post_id
         ORDER BY c.created_at DESC LIMIT 5`,
      ),
      pool.query(
        `SELECT m.id, m.message_text AS "messageText", m.created_at AS "createdAt",
         u.name AS "senderName", u.role AS "senderRole"
         FROM messages m JOIN users u ON u.id=m.sender_id
         WHERE m.receiver_id=$1 ORDER BY m.created_at DESC LIMIT 5`,
        [req.user.id],
      ),
    ]);
    return res.json({
      stats: counts.rows[0],
      recentPosts: recentPosts.rows,
      recentComments: recentComments.rows,
      recentMessages: recentMessages.rows,
    });
  } catch (error) {
    return next(error);
  }
}

export async function users(req, res, next) {
  try {
    const role = ['student', 'staff'].includes(req.query.role) ? req.query.role : null;
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.created_at AS "createdAt"
       FROM users u WHERE u.role <> 'admin' AND ($1::text IS NULL OR u.role=$1)
       ORDER BY u.created_at DESC`,
      [role],
    );
    return res.json({ users: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function listComments(_req, res, next) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.comment_text AS "commentText", c.created_at AS "createdAt",
       u.id AS "userId", u.name, u.role, p.id AS "postId", p.item_name AS "itemName"
       FROM comments c JOIN users u ON u.id=c.user_id JOIN posts p ON p.id=c.post_id
       ORDER BY c.created_at DESC`,
    );
    return res.json({ comments: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function listAnnouncements(_req, res, next) {
  try {
    const result = await pool.query(
      `SELECT a.id, a.title, a.description, a.created_at AS "createdAt", u.name AS "createdBy"
       FROM announcements a JOIN users u ON u.id=a.created_by ORDER BY a.created_at DESC`,
    );
    return res.json({ announcements: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function createAnnouncement(req, res, next) {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  if (!title || title.length > 180 || !description || description.length > 4000) {
    return res.status(400).json({ message: 'A title (up to 180 characters) and description (up to 4,000 characters) are required.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO announcements (title, description, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, title, description, created_at AS "createdAt"`,
      [title, description, req.user.id],
    );
    return res.status(201).json({ announcement: { ...result.rows[0], createdBy: req.user.name } });
  } catch (error) {
    return next(error);
  }
}
