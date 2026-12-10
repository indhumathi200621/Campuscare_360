import { pool } from '../config/db.js';

export async function listPostComments(req, res, next) {
  try {
    const post = await pool.query(
      'SELECT id FROM posts WHERE id=$1 AND ($2::boolean OR status=$3)',
      [req.params.id, req.user.role === 'admin', 'PUBLISHED'],
    );
    if (!post.rowCount) return res.status(404).json({ message: 'Post not found.' });
    const result = await pool.query(
      `SELECT c.id, c.post_id AS "postId", c.user_id AS "userId", c.comment_text AS "commentText",
       c.created_at AS "createdAt", u.name, u.role
       FROM comments c JOIN users u ON u.id=c.user_id
       WHERE c.post_id=$1 ORDER BY c.created_at ASC`,
      [req.params.id],
    );
    return res.json({ comments: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function createComment(req, res, next) {
  const commentText = typeof req.body.commentText === 'string' ? req.body.commentText.trim() : '';
  if (!commentText || commentText.length > 2000) {
    return res.status(400).json({ message: 'Comment is required and must be at most 2,000 characters.' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO comments (post_id, user_id, comment_text)
       SELECT p.id, $2, $3 FROM posts p
       WHERE p.id=$1 AND (p.status='PUBLISHED' OR $4::boolean)
       RETURNING id, post_id AS "postId", user_id AS "userId", comment_text AS "commentText", created_at AS "createdAt"`,
      [req.params.id, req.user.id, commentText, req.user.role === 'admin'],
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Post not found.' });
    return res.status(201).json({ comment: { ...result.rows[0], name: req.user.name, role: req.user.role } });
  } catch (error) {
    return next(error);
  }
}

export async function listMyComments(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.comment_text AS "commentText", c.created_at AS "createdAt",
       p.id AS "postId", p.item_name AS "itemName", p.status AS "postStatus"
       FROM comments c JOIN posts p ON p.id=c.post_id
       WHERE c.user_id=$1 ORDER BY c.created_at DESC`,
      [req.user.id],
    );
    return res.json({ comments: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM comments WHERE id=$1 RETURNING id', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: 'Comment not found.' });
    return res.json({ message: 'Comment deleted successfully.' });
  } catch (error) {
    return next(error);
  }
}
