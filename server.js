const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// 初始化数据文件
function initDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    const initialData = { posts: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
    console.log('✅ 数据文件已创建');
  }
}

// 读取数据
function readData() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('读取数据失败:', err);
    return { posts: [] };
  }
}

// 写入数据
function writeData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (err) {
    console.error('写入数据失败:', err);
    return false;
  }
}

// 生成管理码
function generateAdminCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// 管理员码（固定）
const ADMIN_CODE = process.env.ADMIN_CODE || 'ADMIN123'; // 可以改成你想要的管理员码

// 格式化时间
function formatTimeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const diff = now - date;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';
  
  return date.toLocaleDateString('zh-CN');
}

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// 初始化数据文件
initDataFile();

// 获取所有帖子
app.get('/api/posts', (req, res) => {
  try {
    const { sort = 'latest', tag = '' } = req.query;
    const data = readData();
    let posts = data.posts;

    // 为每个帖子添加时间显示
    posts = posts.map(post => ({
      ...post,
      time_ago: formatTimeAgo(post.created_at)
    }));

    // 筛选标签
    if (tag && tag !== '') {
      posts = posts.filter(p => p.tag === tag);
    }

    // 排序
    if (sort === 'hot') {
      posts.sort((a, b) => b.likes - a.likes || new Date(b.created_at) - new Date(a.created_at));
    } else {
      posts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    res.json(posts);
  } catch (err) {
    console.error('获取帖子失败:', err);
    res.status(500).json({ error: '获取帖子失败' });
  }
});

// 搜索帖子
app.get('/api/search', (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.trim().length === 0) {
      return res.status(400).json({ error: '搜索关键词不能为空' });
    }

    const data = readData();
    const keyword = q.trim().toLowerCase();
    
    let posts = data.posts.filter(post => {
      // 搜索帖子内容
      if (post.content.toLowerCase().includes(keyword)) {
        return true;
      }
      // 搜索回复内容
      if (post.replies && post.replies.some(reply => 
        reply.content.toLowerCase().includes(keyword)
      )) {
        return true;
      }
      return false;
    });

    // 添加时间显示
    posts = posts.map(post => ({
      ...post,
      time_ago: formatTimeAgo(post.created_at)
    }));

    // 按时间倒序
    posts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json(posts);
  } catch (err) {
    console.error('搜索失败:', err);
    res.status(500).json({ error: '搜索失败' });
  }
});

// 获取单个帖子详情
app.get('/api/posts/:id', (req, res) => {
  try {
    const data = readData();
    const post = data.posts.find(p => p.id === req.params.id);
    
    if (!post) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    // 添加时间显示
    post.time_ago = formatTimeAgo(post.created_at);
    post.replies = post.replies || [];
    post.reply_count = post.replies.length;

    res.json(post);
  } catch (err) {
    console.error('获取帖子详情失败:', err);
    res.status(500).json({ error: '获取帖子详情失败' });
  }
});

// 创建新帖子
app.post('/api/posts', (req, res) => {
  try {
    const { content, tag = '生活' } = req.body;
    
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: '内容不能为空' });
    }

    const data = readData();
    const id = Date.now().toString();
    const adminCode = generateAdminCode();
    
    const newPost = {
      id,
      content: content.trim(),
      tag,
      admin_code: adminCode,
      likes: 0,
      replies: [],
      reply_count: 0,
      created_at: new Date().toISOString(),
      time_ago: '刚刚'
    };

    data.posts.push(newPost);
    
    if (writeData(data)) {
      res.json({ 
        success: true, 
        postId: id,
        adminCode 
      });
    } else {
      res.status(500).json({ error: '保存失败' });
    }
  } catch (err) {
    console.error('创建帖子失败:', err);
    res.status(500).json({ error: '创建帖子失败' });
  }
});

// 添加回复
app.post('/api/posts/:id/replies', (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: '回复内容不能为空' });
    }

    const data = readData();
    const postIndex = data.posts.findIndex(p => p.id === req.params.id);
    
    if (postIndex === -1) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    const reply = {
      id: Date.now().toString(),
      content: content.trim(),
      created_at: new Date().toISOString()
    };

    if (!data.posts[postIndex].replies) {
      data.posts[postIndex].replies = [];
    }

    data.posts[postIndex].replies.push(reply);
    data.posts[postIndex].reply_count = data.posts[postIndex].replies.length;
    
    console.log('回复添加成功，当前回复数:', data.posts[postIndex].reply_count);
    
    if (writeData(data)) {
      res.json({ success: true });
    } else {
      res.status(500).json({ error: '保存回复失败' });
    }
  } catch (err) {
    console.error('添加回复失败:', err);
    res.status(500).json({ error: '添加回复失败' });
  }
});

// 点赞帖子
app.post('/api/posts/:id/like', (req, res) => {
  try {
    const data = readData();
    const postIndex = data.posts.findIndex(p => p.id === req.params.id);
    
    if (postIndex === -1) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    data.posts[postIndex].likes = (data.posts[postIndex].likes || 0) + 1;
    
    if (writeData(data)) {
      res.json({ success: true, likes: data.posts[postIndex].likes });
    } else {
      res.status(500).json({ error: '点赞失败' });
    }
  } catch (err) {
    console.error('点赞失败:', err);
    res.status(500).json({ error: '点赞失败' });
  }
});

// 删除帖子（支持普通管理码和管理员码）
app.delete('/api/posts/:id', (req, res) => {
  try {
    const { adminCode } = req.body;
    
    if (!adminCode) {
      return res.status(400).json({ error: '需要提供管理码' });
    }

    const data = readData();
    const postIndex = data.posts.findIndex(p => p.id === req.params.id);
    
    if (postIndex === -1) {
      return res.status(404).json({ error: '帖子不存在' });
    }
    
    // 检查管理码：要么是帖子的管理码，要么是正确的管理员码
    const isOwner = data.posts[postIndex].admin_code === adminCode;
    const isAdmin = adminCode === ADMIN_CODE;
    
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: '管理码错误' });
    }

    data.posts.splice(postIndex, 1);
    
    if (writeData(data)) {
      res.json({ success: true });
    } else {
      res.status(500).json({ error: '删除失败' });
    }
  } catch (err) {
    console.error('删除帖子失败:', err);
    res.status(500).json({ error: '删除帖子失败' });
  }
});

// 获取标签统计
app.get('/api/tags', (req, res) => {
  try {
    const data = readData();
    const tagCounts = {};
    
    data.posts.forEach(post => {
      tagCounts[post.tag] = (tagCounts[post.tag] || 0) + 1;
    });

    const tags = Object.entries(tagCounts).map(([tag, count]) => ({
      tag,
      count
    }));

    res.json(tags);
  } catch (err) {
    console.error('获取标签失败:', err);
    res.status(500).json({ error: '获取标签失败' });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🌳 树洞网站运行在 http://localhost:${PORT}`);
  console.log(`📝 数据文件: ${DATA_FILE}`);
});
