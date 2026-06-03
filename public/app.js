// ====== 树洞 - 纯前端版本 (localStorage) ======

const STORAGE_KEY = 'treehole_posts';
let currentSort = 'latest';
let currentTag = '';
let currentSearch = '';

// ====== 数据操作（localStorage）======

function getPosts() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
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

function searchPosts() {
  const keyword = document.getElementById('searchInput').value.trim();
  if (!keyword) {
    currentSearch = '';
    loadPosts();
    return;
  }
  currentSearch = keyword;

  const posts = getPosts();
  const filtered = posts.filter(p =>
    p.content.toLowerCase().includes(keyword.toLowerCase()) ||
    p.tag.toLowerCase().includes(keyword.toLowerCase())
  );

  if (currentSort === 'hot') {
    filtered.sort((a, b) => (b.likes || 0) - (a.likes || 0));
  }

  renderPosts(filtered, filtered.length === 0 ? '没有找到相关帖子' : null);
}

function handleSearch(event) {
  if (event.key === 'Enter') searchPosts();
}

// ====== 加载帖子列表 =====

function loadPosts() {
  let posts = getPosts();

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
        <span class="like-btn" onclick="event.stopPropagation(); likePost('${post.id}', this)">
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

function submitPost() {
  const content = document.getElementById('postContent').value.trim();
  const tag = document.getElementById('postTag').value;

  if (!content) { alert('请输入内容'); return; }

  const post = {
    id: generateId(),
    content: content,
    tag: tag,
    created_at: new Date().toISOString(),
    likes: 0,
    replies: [],
    adminCode: generateAdminCode()
  };

  const posts = getPosts();
  posts.unshift(post);
  savePosts(posts);

  document.getElementById('adminCode').textContent = post.adminCode;
  document.getElementById('adminCodeDisplay').style.display = 'block';
  document.getElementById('postContent').value = '';

  loadPosts();
  loadTags();

  alert('发布成功！请保存你的管理码：' + post.adminCode);
}

// ====== 帖子详情弹窗 =====

function openPost(id) {
  const posts = getPosts();
  const post = posts.find(p => p.id === id);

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

function submitReply(postId) {
  const content = document.getElementById('replyContent').value.trim();
  if (!content) { alert('请输入回复内容'); return; }

  const posts = getPosts();
  const post = posts.find(p => p.id === postId);
  if (!post) { alert('帖子不存在'); return; }

  if (!post.replies) post.replies = [];
  post.replies.push({
    id: generateId(),
    content: content,
    created_at: new Date().toISOString()
  });

  savePosts(posts);
  openPost(postId); // 刷新弹窗
}

// ====== 点赞 =====

function likePost(id, btnElement) {
  const posts = getPosts();
  const post = posts.find(p => p.id === id);
  if (!post) return;

  post.likes = (post.likes || 0) + 1;
  savePosts(posts);

  if (btnElement) {
    btnElement.innerHTML = `❤️ ${post.likes}`;
    btnElement.classList.add('liked');
  }

  // 刷新当前视图
  if (currentSearch) searchPosts(); else loadPosts();
}

// ====== 删除 =====

function deletePost(id) {
  const adminCode = prompt('请输入管理码：');
  if (!adminCode) return;

  const posts = getPosts();
  const idx = posts.findIndex(p => p.id === id);
  if (idx === -1) { alert('帖子不存在'); return; }

  if (posts[idx].adminCode !== adminCode) {
    alert('管理码错误');
    return;
  }

  posts.splice(idx, 1);
  savePosts(posts);

  alert('删除成功');
  closeModal();
  loadPosts();
  loadTags();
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

function loadTags() {
  const posts = getPosts();
  const tagCount = {};
  posts.forEach(p => {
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
