require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');

const {
  DB_HOST, DB_USER, DB_PASS, DB_NAME, PORT,
  JWT_SECRET, JWT_EXPIRES_IN, BCRYPT_SALT_ROUNDS
} = process.env;

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static('../')); 

const pool = mysql.createPool({
  host: DB_HOST || 'localhost',
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10
});

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN || '7d' });
}

async function getUserByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0];
}

async function getUserById(id) {
  const [rows] = await pool.query('SELECT id, username, email, created_at FROM users WHERE id = ?', [id]);
  return rows[0];
}

async function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ message: 'Unauthorized' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = await getUserById(payload.id);
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

app.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ message: 'Missing fields' });

    const existing = await getUserByEmail(email);
    if (existing) return res.status(400).json({ message: 'Email already used' });

    const saltRounds = parseInt(BCRYPT_SALT_ROUNDS || '10', 10);
    const password_hash = await bcrypt.hash(password, saltRounds);

    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, password_hash]
    );

    const user = { id: result.insertId, username, email };
    const token = signToken({ id: user.id });

    res.json({ message: 'ok', user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await getUserByEmail(email);
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    const token = signToken({ id: user.id });
    const publicUser = { id: user.id, username: user.username, email: user.email };
    res.json({ message: 'ok', user: publicUser, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during login' });
  }
});

app.post('/api/posts', authMiddleware, async (req, res) => {
  try {
    const { title, content, anonymous } = req.body;
    if (!title || !content) return res.status(400).json({ message: 'Missing fields' });

    const [result] = await pool.query(
      'INSERT INTO posts (user_id, title, content, anonymous) VALUES (?, ?, ?, ?)',
      [req.user.id, title, content, anonymous ? 1 : 0]
    );
    res.json({ message: 'ok', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating post' });
  }
});

app.get('/api/posts', async (req, res) => {
  try {
    const [postRows] = await pool.query(
      `SELECT p.id, p.title, p.content, p.anonymous, p.created_at, u.username AS author_username
       FROM posts p 
       JOIN users u ON p.user_id = u.id 
       ORDER BY p.created_at DESC`
    );

    const [replyRows] = await pool.query(
      `SELECT r.id, r.post_id, r.content, r.created_at, u.username AS username
       FROM replies r 
       JOIN users u ON r.user_id = u.id
       ORDER BY r.created_at ASC`
    );

    const repliesMap = new Map();
    replyRows.forEach(reply => {
      if (!repliesMap.has(reply.post_id)) {
        repliesMap.set(reply.post_id, []);
      }
      repliesMap.get(reply.post_id).push({
        id: reply.id,
        content: reply.content,
        created_at: reply.created_at,
        username: reply.username
      });
    });

    const posts = postRows.map(row => ({
      id: row.id,
      title: row.title,
      content: row.content,
      anonymous: row.anonymous,
      created_at: row.created_at,
      author: {
        username: row.author_username
      },
      replies: repliesMap.get(row.id) || []
    }));

    res.json({ posts });
  } catch (err) {
    console.error("Error fetching posts:", err);
    res.status(500).json({ message: 'Server error fetching posts' });
  }
});

app.get('/api/posts/:postId', async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    
    const [[postRow]] = await pool.query(
      `SELECT p.id, p.title, p.content, p.anonymous, p.created_at, u.username
       FROM posts p LEFT JOIN users u ON p.user_id = u.id WHERE p.id = ?`, [postId]
    );
    if (!postRow) return res.status(404).json({ message: 'Not found' });

    const [replies] = await pool.query(
      `SELECT r.id, r.content, r.created_at, u.username
       FROM replies r LEFT JOIN users u ON r.user_id = u.id
       WHERE r.post_id = ? ORDER BY r.created_at ASC`, [postId]
    );

    const post = {
      id: postRow.id,
      title: postRow.title,
      content: postRow.content,
      created_at: postRow.created_at,
      author: postRow.anonymous 
        ? { username: 'Анонім' } 
        : { username: postRow.username || 'Видалений користувач' },
      replies: replies.map(r => ({
          id: r.id,
          content: r.content,
          created_at: r.created_at,
          username: r.username || 'Видалений користувач'
      }))
    };
    res.json({ post });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error loading single post' });
  }
});

app.post('/api/posts/:postId/replies', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    const postId = Number(req.params.postId);
    if (!content || !postId) return res.status(400).json({ message: 'Missing fields' });

    const [result] = await pool.query(
      'INSERT INTO replies (post_id, user_id, content) VALUES (?, ?, ?)',
      [postId, req.user.id, content]
    );
    res.json({ message: 'ok', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error creating reply' });
  }
});


const listenPort = parseInt(PORT || '3000', 10);
app.listen(listenPort, () => console.log(`Server running on http://localhost:${listenPort}`));

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; 
    
    if (token == null) {
        return res.status(401).json({ message: 'Необхідна авторизація.' }); 
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ message: 'Токен недійсний або прострочений.' });
        }
        req.user = user;
        next();
    });
}

app.get('/api/user/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id; 
    
    const [[profileRow]] = await pool.query(
        'SELECT username, email, created_at, bday FROM users WHERE id = ?',
        [userId]
        
    );

    if (!profileRow.bday) {
        profileRow.bday = new Date('2003-09-09').toISOString(); 
    }
    const [[postCountRow]] = await pool.query(
      'SELECT COUNT(*) as post_count FROM posts WHERE user_id = ?', 
      [userId]
    );
    const [[replyCountRow]] = await pool.query(
      'SELECT COUNT(*) as reply_count FROM replies WHERE user_id = ?', 
      [userId]
    );

    const [userPosts] = await pool.query(
        `SELECT id, title, content, created_at, anonymous 
         FROM posts WHERE user_id = ? 
         ORDER BY created_at DESC LIMIT 15`, 
        [userId]
    );

    const activity = [
        { date: '2025-10-01', posts: 3, replies: 12 },
        { date: '2025-11-01', posts: 5, replies: 20 },
        { date: '2025-12-01', posts: 8, replies: 35 }
    ];
    
    
    res.json({
      profile: profileRow,
      postCount: postCountRow.post_count,
      replyCount: replyCountRow.reply_count,
      activityData: activity,
      userPosts: userPosts
    });

  } catch (err) {
    console.error("User Stats Error:", err);
    res.status(500).json({ message: 'Error fetching user statistics' });
  }
});