
// ====== Toast 通知系统 ======

function showToast(message, type = 'info') {
  // 移除已有 toast
  const existingToast = document.querySelector('.toast');
  if (existingToast) {
    existingToast.remove();
  }
  
  // 创建 toast 元素
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  // 触发动画
  setTimeout(() => toast.classList.add('show'), 10);
  
  // 3秒后自动移除
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}


// ====== 点赞状态管理 ======

// 从 localStorage 读取已点赞的帖子 ID 列表
function getLikedPosts() {
  const liked = localStorage.getItem('likedPosts');
  return liked ? JSON.parse(liked) : [];
}

// 保存已点赞的帖子 ID 列表
function saveLikedPosts(likedArray) {
  localStorage.setItem('likedPosts', JSON.stringify(likedArray));
}

// 检查某帖子是否已点赞
function isPostLiked(postId) {
  const liked = getLikedPosts();
  return liked.includes(postId);
}

// 切换点赞状态（点赞/取消点赞）
function toggleLike(postId) {
  let liked = getLikedPosts();
  const index = liked.indexOf(postId);  
  
  if (index === -1) {
    // 未点赞 -> 添加点赞
    liked.push(postId);
    saveLikedPosts(liked);
    return true; // 返回 true 表示「点赞」
  } else {
    // 已点赞 -> 取消点赞
    liked.splice(index, 1);
    saveLikedPosts(liked);
    return false; // 返回 false 表示「取消点赞」
  }
}

// 更新点赞按钮 UI 状态
function updateLikeButton(postId, btnElement) {
  const liked = isPostLiked(postId);
  if (liked) {
    btnElement.classList.add('liked');
    btnElement.style.color = '#e0245e';
  } else {
    btnElement.classList.remove('liked');
    btnElement.style.color = '';
  }
}


// ====== 树洞 - Supabase 版本 ======

const SUPABASE_URL = 'https://awhfnpkltcdxftovhhfa.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_YYnkNSzw8SX7n23UeOY9Ug_0ADW9aOM';

let currentSort = 'latest';
let currentTag = '';
let currentSearch = '';

// ====== Supabase 客户端（轻量实现）======
// 使用 Supabase REST API，无需额外 SDK

async function supabaseRequest(table, options = {}) {
  const { method = 'GET', body, select = '*', filter } = options;
  let url = `${SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(select)}`;

  if (filter) {
    Object.entries(filter).forEach(([key, value]) => {
      url += `&${key}=eq.${encodeURIComponent(value)}`;
    });
  }

  const headers = {
    'apikey': SUPABASE_ANON_KEY,
    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    'Prefer': method === 'POST' ? 'return=representation' : ''
  };

  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  
  if (!response.ok) {
    const error = await response.text();
    console.error('Supabase error:', response.status, error);
    throw new Error(`API 错误: ${response.status}`);
  }

  if (method === 'DELETE') return true;
  return response.json();
}

// ====== 数据操作（Supabase）======

async function getPosts() {
  try {
    return await supabaseRequest('posts', {
      select: '*,replies(id,content,created_at)',
      order: currentSort === 'hot' ? 'likes.desc' : 'created_at.desc'
    });
  } catch (e) {
    console.error('获取帖子失败:', e);
    return [];
  }
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}

function generateAdminCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// ====== 页面初始化 =====

document.addEventListener('DOMContentLoaded', () => {
  loadPosts();
  loadTags();
});

// ====== 搜索 =====

async function searchPosts() {
  const keyword = document.getElementById('searchInput').value.trim();
  if (!keyword) {
    currentSearch = '';
    loadPosts();
    return;
  }
  currentSearch = keyword;

  try {
    // Supabase 使用 or + ilike 模糊搜索
    const url = `${SUPABASE_URL}/rest/v1/posts?select=*,replies(id,content,created_at)&or=(content.ilike.*${encodeURIComponent(keyword)}*,tag.ilike.*${encodeURIComponent(keyword)}*)`;
    
    const response = await fetch(url, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (!response.ok) throw new Error('搜索失败');
    
    let posts = await response.json();

    if (currentSort === 'hot') {
      posts.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    }

    renderPosts(posts, posts.length === 0 ? '没有找到相关帖子' : null);
  } catch (e) {
    console.error('搜索失败:', e);
    renderPosts([], '搜索失败，请重试');
  }
}

function handleSearch(event) {
  if (event.key === 'Enter') searchPosts();
}

// ====== 加载帖子列表 =====

async function loadPosts() {
  try {
    let posts = await getPosts();

    // 排序
    if (currentSort === 'hot') {
      posts.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else {
      posts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    // 标签筛选
    if (currentTag) {
      posts = posts.filter(p => p.tag === currentTag);
    }

    renderPosts(posts, posts.length === 0 ? '还没有帖子，来发第一个吧！' : null);
    loadTagsFromData(posts);
    // 更新所有点赞按钮状态
    document.querySelectorAll('[id^="like-btn-"]').forEach(btn => {
      const postId = btn.id.replace('like-btn-', '');
      updateLikeButton(postId, btn);
    });

  } catch (e) {
    console.error('加载失败:', e);
    renderPosts([], '加载失败，请刷新重试');
  }
}

function renderPosts(posts, emptyMsg) {
  const postsList = document.getElementById('postsList');
  if (!postsList) return;

  if (!posts || posts.length === 0) {
    postsList.innerHTML = `<p class="no-posts">${emptyMsg || '加载失败'}</p>`;
    return;
  }

  postsList.innerHTML = posts.map(post => createPostCard(post)).join('');
}

// ====== 帖子卡片 =====

function createPostCard(post) {
  const timeDisplay = formatTime(post.created_at);
  return `
    <div class="post-card" onclick="openPost('${post.id}')">
      <div class="post-header">
        <span class="post-tag">${getTagEmoji(post.tag)} ${post.tag}</span>
        <span class="post-time">${timeDisplay}</span>
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <div class="post-footer">
        <span class="like-btn" id="like-btn-${post.id}" onclick="event.stopPropagation(); likePost('${post.id}', this)">
          ❤️ ${post.likes || 0}
        </span>
        <span class="reply-count" onclick="event.stopPropagation(); openPost('${post.id}')">
          💬 ${post.replies ? post.replies.length : 0}
        </span>
      </div>
    </div>
  `;
}

// ====== 发帖 =====


// ====== 输入验证 & 防护 ======

function sanitizeInput(text) {
  if (!text) return '';
  return text.replace(/<script[^>]*>.*?<\/script>/gi, '')
             .replace(/<script[^>]*\/>/gi, '')
             .replace(/javascript:/gi, '')
             .trim();
}

function checkRateLimit() {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxPosts = 3;
  let posts = JSON.parse(localStorage.getItem('rateLimit') || '[]');
  posts = posts.filter(t => now - t < windowMs);
  if (posts.length >= maxPosts) return false;
  posts.push(now);
  localStorage.setItem('rateLimit', JSON.stringify(posts));
  return true;
}

async function submitPost() {
  const content = document.getElementById('postContent').value.trim();
  const tag = document.getElementById('postTag').value;

  // 输入验证
  if (!content) { showToast('请输入内容', 'error'); return; }
  if (content.length > 1000) { showToast('内容最多1000字符', 'error'); return; }
  const title = document.getElementById('postTitle')?.value.trim() || '';
  if (title.length > 100) { showToast('标题最多100字符', 'error'); return; }
  
  // 限流检查
  if (!checkRateLimit()) {
    showToast('发帖太频繁，请1分钟后再试', 'error');
    return;
  }
  
  // 清理恶意输入
  const cleanContent = sanitizeInput(content);

  const post = {
    id: generateId(),
    content: cleanContent,
    tag: tag,
    created_at: new Date().toISOString(),
    likes: 0,
    admin_code: generateAdminCode()
  };

  try {
    const result = await supabaseRequest('posts', {
      method: 'POST',
      body: post,
      select: '*'
    });

    const savedPost = Array.isArray(result) ? result[0] : result;

    document.getElementById('adminCode').textContent = savedPost.admin_code || post.admin_code;
    document.getElementById('adminCodeDisplay').style.display = 'block';
    document.getElementById('postContent').value = '';

    loadPosts();

    showToast('发布成功！请保存你的管理码：' + (savedPost.admin_code || post.admin_code), 'success');
  } catch (e) {
    console.error('发布失败:', e);
    showToast('发布失败，请重试', 'error');
  }
}

// ====== 帖子详情弹窗 =====

async function openPost(id) {
  try {
    const posts = await supabaseRequest('posts', {
      filter: { id: id },
      select: '*,replies(id,content,created_at)'
    });

    const post = Array.isArray(posts) ? posts[0] : posts;
    if (!post) { alert('帖子不存在'); return; }

    const modalBody = document.getElementById('modalBody');
    modalBody.innerHTML = `
      <div class="modal-post-content">
        <div class="post-header">
          <span class="post-tag">${getTagEmoji(post.tag)} ${post.tag}</span>
          <span class="post-time">${formatTime(post.created_at)}</span>
        </div>
        <p style="margin-top: 15px; line-height: 1.8;">${escapeHtml(post.content)}</p>
        <div class="post-footer" style="margin-top: 15px;">
          <span>❤️ ${post.likes || 0}</span>
        </div>
        <button class="delete-btn" onclick="deletePost('${post.id}')">🗑️ 删除帖子</button>
      </div>

      <div class="replies-section">
        <h3>💬 回复 (${post.replies ? post.replies.length : 0})</h3>
        <div id="repliesList">
          ${(post.replies || []).map(reply => createReplyHTML(reply)).join('')}
        </div>

        <div class="reply-form">
          <textarea id="replyContent" placeholder="写下你的回复..." rows="3"></textarea>
          <button id="submitReply" onclick="submitReply('${post.id}')">回复</button>
        </div>
      </div>
    `;

    document.getElementById('postModal').style.display = 'block';
  } catch (e) {
    console.error('打开帖子失败:', e);
    alert('加载失败，请重试');
  }
}

// ====== 回复 =====

function createReplyHTML(reply) {
  return `
    <div class="reply-item">
      <div class="reply-meta">匿名 · ${formatTime(reply.created_at)}</div>
      <div class="reply-content">${escapeHtml(reply.content)}</div>
    </div>
  `;
}

async function submitReply(postId) {
  const content = document.getElementById('replyContent').value.trim();
  if (!content) { alert('请输入回复内容'); return; }

  const reply = {
    id: generateId(),
    content: content,
    created_at: new Date().toISOString(),
    post_id: postId
  };

  try {
    await supabaseRequest('replies', {
      method: 'POST',
      body: reply
    });

    openPost(postId); // 刷新弹窗
  } catch (e) {
    console.error('回复失败:', e);
    alert('回复失败，请重试');
  }
}

// ====== 点赞 =====

async function likePost(id, btnElement) {
  try {
    // 先获取当前点赞数
    const posts = await supabaseRequest('posts', { filter: { id: id }, select: 'likes' });
    const post = Array.isArray(posts) ? posts[0] : posts;
    if (!post) return;

    // 切换点赞状态
    const isLiking = toggleLike(id);
    const newLikes = isLiking 
      ? (post.likes || 0) + 1 
      : Math.max((post.likes || 0) - 1, 0);

    // 更新点赞数
    await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${id}`, {
      method: 'PATCH',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({ likes: newLikes })
    });

    // 更新按钮 UI
    if (btnElement) {
      btnElement.innerHTML = `❤️ ${newLikes}`;
      updateLikeButton(id, btnElement);
      
      // 添加心跳动画（仅点赞时）
      if (isLiking) {
        btnElement.style.animation = 'none';
        setTimeout(() => btnElement.style.animation = 'heartBeat 0.6s ease-in-out', 10);
      }
    }

    // 刷新当前视图
    if (currentSearch) searchPosts(); else loadPosts();
  } catch (e) {
    console.error('点赞失败:', e);
  }
}

// ====== 删除 =====

async function deletePost(id) {
  const adminCode = prompt('请输入管理码：');
  if (!adminCode) return;

  try {
    // 验证管理码
    const posts = await supabaseRequest('posts', { filter: { id: id }, select: 'admin_code' });
    const post = Array.isArray(posts) ? posts[0] : posts;
    if (!post) { alert('帖子不存在'); return; }

    // 全局管理员码或帖子管理码
    const GLOBAL_ADMIN_CODE = '266516';
    if (post.admin_code !== adminCode && adminCode !== GLOBAL_ADMIN_CODE) {
      alert('管理码错误');
      return;
    }

    // 先删除关联的回复
    await fetch(`${SUPABASE_URL}/rest/v1/replies?post_id=eq.${id}`, {
      method: 'DELETE',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    // 再删除帖子
    await fetch(`${SUPABASE_URL}/rest/v1/posts?id=eq.${id}`, {
      method: 'DELETE',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    showToast('删除成功', 'success');
    closeModal();
    loadPosts();
    loadTags();
  } catch (e) {
    console.error('删除失败:', e);
    alert('删除失败，请重试');
  }
}

// ====== 排序 & 标签筛选 =====

function changeSort(sort) {
  currentSort = sort;
  document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
  event.target.classList.add('active');

  currentSearch = '';
  document.getElementById('searchInput').value = '';
  loadPosts();
}

function filterByTag() {
  currentTag = document.getElementById('tagFilter').value;
  currentSearch = '';
  document.getElementById('searchInput').value = '';
  loadPosts();
}

// ====== 标签列表 =====

async function loadTags() {
  try {
    const posts = await supabaseRequest('posts', { select: 'tag' });
    loadTagsFromData(posts);
  } catch (e) {
    console.error('加载标签失败:', e);
  }
}

function loadTagsFromData(posts) {
  const tagCount = {};
  (posts || []).forEach(p => {
    tagCount[p.tag] = (tagCount[p.tag] || 0) + 1;
  });

  const tagFilter = document.getElementById('tagFilter');
  const currentValue = tagFilter.value;
  tagFilter.innerHTML = '<option value="">全部标签</option>';

  Object.entries(tagCount).forEach(([tag, count]) => {
    const option = document.createElement('option');
    option.value = tag;
    option.textContent = `${getTagEmoji(tag)} ${tag} (${count})`;
    tagFilter.appendChild(option);
  });

  tagFilter.value = currentValue;
}

// ====== 弹窗控制 =====

function closeModal() {
  document.getElementById('postModal').style.display = 'none';
}

window.onclick = function(event) {
  const modal = document.getElementById('postModal');
  if (event.target == modal) closeModal();
};

// ====== 工具函数 =====

function formatTime(timestamp) {
  if (!timestamp) return '刚刚';
  const now = new Date();
  const date = new Date(timestamp);
  const diff = now - date;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';

  return date.toLocaleDateString('zh-CN');
}

function getTagEmoji(tag) {
  const emojis = { '生活': '🏠', '情感': '💕', '工作': '💼', '学习': '📚', '其他': '🌟' };
  return emojis[tag] || '🌟';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ====== 波纹效果初始化 ======

document.addEventListener('DOMContentLoaded', () => {
  // 为所有按钮添加波纹效果
  const buttons = document.querySelectorAll('button, .btn, .tag-btn, .like-btn');
  buttons.forEach(btn => {
    if (!btn.classList.contains('btn-ripple')) {
      btn.classList.add('btn-ripple');
    }
  });
  
  console.log('✅ 波纹效果已初始化');
});

