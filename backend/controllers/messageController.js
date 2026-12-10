import { pool } from '../config/db.js';

const messageColumns = `m.id, m.sender_id AS "senderId", sender.name AS "senderName", sender.role AS "senderRole",
  m.receiver_id AS "receiverId", receiver.name AS "receiverName", receiver.role AS "receiverRole",
  m.message_text AS "messageText", m.is_read AS "isRead", m.created_at AS "createdAt"`;

export async function listMessages(req, res, next) {
  try {
    const result = req.user.role === 'admin'
      ? await pool.query(
        `SELECT ${messageColumns} FROM messages m
         JOIN users sender ON sender.id=m.sender_id JOIN users receiver ON receiver.id=m.receiver_id
         ORDER BY m.created_at ASC`,
      )
      : await pool.query(
        `SELECT ${messageColumns} FROM messages m
         JOIN users sender ON sender.id=m.sender_id JOIN users receiver ON receiver.id=m.receiver_id
         WHERE m.sender_id=$1 OR m.receiver_id=$1 ORDER BY m.created_at ASC`,
        [req.user.id],
      );
    return res.json({ messages: result.rows });
  } catch (error) {
    return next(error);
  }
}

export async function createMessage(req, res, next) {
  const messageText = typeof req.body.messageText === 'string' ? req.body.messageText.trim() : '';
  if (!messageText || messageText.length > 4000) {
    return res.status(400).json({ message: 'Message is required and must be at most 4,000 characters.' });
  }
  try {
    let receiverId;
    if (req.user.role === 'admin') {
      receiverId = Number(req.body.receiverId);
      if (!Number.isSafeInteger(receiverId) || receiverId <= 0) {
        return res.status(400).json({ message: 'Choose a valid conversation recipient.' });
      }
      const receiver = await pool.query(
        'SELECT id FROM users WHERE id=$1 AND role IN ($2, $3)',
        [receiverId, 'student', 'staff'],
      );
      if (!receiver.rowCount) return res.status(404).json({ message: 'Student or staff recipient not found.' });
    } else {
      const admin = await pool.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
      if (!admin.rowCount) return res.status(503).json({ message: 'No administrator account is available yet.' });
      receiverId = admin.rows[0].id;
    }
    const result = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, message_text)
       VALUES ($1, $2, $3)
       RETURNING id, sender_id AS "senderId", receiver_id AS "receiverId",
       message_text AS "messageText", is_read AS "isRead", created_at AS "createdAt"`,
      [req.user.id, receiverId, messageText],
    );
    return res.status(201).json({ message: { ...result.rows[0], senderName: req.user.name, senderRole: req.user.role } });
  } catch (error) {
    return next(error);
  }
}

export async function markMessageRead(req, res, next) {
  try {
    const result = await pool.query(
      `UPDATE messages SET is_read=TRUE WHERE id=$1 AND receiver_id=$2
       RETURNING id, is_read AS "isRead"`,
      [req.params.id, req.user.id],
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Message not found.' });
    return res.json({ message: result.rows[0] });
  } catch (error) {
    return next(error);
  }
}
