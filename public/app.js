let currentSort = 'latest';
let currentTag = '';
let currentSearch = '';

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
  console.log('页面加载完成');
  loadPosts();
  loadTags();
});

// 搜索帖子
async function searchPosts() {
  const searchInput = document.getElementById('searchInput');
  const keyword = searchInput.value.trim();
  
  if (!keyword) {
    currentSearch = '';
    loadPosts();
    return;
  }
  
  currentSearch = keyword;
  const postsList = document.getElementById('postsList');
  postsList.innerHTML = '<p class="loading">搜索中...</p>';

  try {
    console.log('搜索关键词:', keyword);
    const response = await fetch(`/api/search?q=${encodeURIComponent(keyword)}`);
    const posts = await response.json();
    
    console.log('搜索结果:', posts);

    if (posts.length === 0) {
      postsList.innerHTML = '<p class="no-posts">没有找到相关帖子</p>';
      return;
    }

    postsList.innerHTML = posts.map(post => createPostCard(post)).join('');
  } catch (err) {
    postsList.innerHTML = '<p class="loading">搜索失败，请重试</p>';
    console.error('搜索失败:', err);
  }
}

// 处理搜索框回车
function handleSearch(event) {
  if (event.key === 'Enter') {
    searchPosts();
  }
}

// 加载所有帖子
async function loadPosts() {
  const postsList = document.getElementById('postsList');
  if (!postsList) {
    console.error('postsList元素不存在');
    return;
  }
  
  postsList.innerHTML = '<p class="loading">加载中...</p>';

  try {
    let url = '/api/posts?';
    if (currentSort) {
      url += `sort=${currentSort}&`;
    }
    if (currentTag) {
      url += `tag=${encodeURIComponent(currentTag)}&`;
    }

    console.log('正在加载帖子:', url);
    const response = await fetch(url);
    const posts = await response.json();
    
    console.log('获取到帖子:', posts);

    if (posts.length === 0) {
      postsList.innerHTML = '<p class="no-posts">还没有帖子，来发第一个吧！</p>';
      return;
    }

    postsList.innerHTML = posts.map(post => createPostCard(post)).join('');
  } catch (err) {
    postsList.innerHTML = '<p class="loading">加载失败，请刷新重试</p>';
    console.error('加载帖子失败:', err);
  }
}

// 创建帖子卡片HTML
function createPostCard(post) {
  const timeDisplay = post.time_ago || formatTime(post.created_at);
  return `
    <div class="post-card" onclick="openPost('${post.id}')">
      <div class="post-header">
        <span class="post-tag">${getTagEmoji(post.tag)} ${post.tag}</span>
        <span class="post-time">${timeDisplay}</span>
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <div class="post-footer">
        <span class="like-btn" onclick="event.stopPropagation(); likePost('${post.id}', this)">
          💬 ${post.likes || 0}
        </span>
        <span class="reply-count" onclick="event.stopPropagation(); openPost('${post.id}')">
          💬 ${post.reply_count || 0}
        </span>
      </div>
    </div>
  `;
}

// 提交新帖子
async function submitPost() {
  const content = document.getElementById('postContent').value.trim();
  const tag = document.getElementById('postTag').value;

  if (!content) {
    alert('请输入内容');
    return;
  }

  try {
    console.log('提交帖子:', { content, tag });
    const response = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, tag })
    });

    const result = await response.json();
    console.log('提交结果:', result);

    if (result.success) {
      // 显示管理码
      document.getElementById('adminCode').textContent = result.adminCode;
      document.getElementById('adminCodeDisplay').style.display = 'block';
      
      // 清空输入框
      document.getElementById('postContent').value = '';
      
      // 重新加载帖子
      loadPosts();
      loadTags();
      
      alert('发布成功！请保存你的管理码：' + result.adminCode);
    } else {
      alert('发布失败：' + (result.error || '未知错误'));
    }
  } catch (err) {
    alert('发布失败，请检查网络连接');
    console.error('提交帖子失败:', err);
  }
}

// 打开帖子详情
async function openPost(id) {
  try {
    console.log('打开帖子:', id);
    const response = await fetch(`/api/posts/${id}`);
    const post = await response.json();

    if (!post || post.error) {
      alert('帖子不存在');
      return;
    }

    console.log('帖子详情:', post);
    const modalBody = document.getElementById('modalBody');
    modalBody.innerHTML = `
      <div class="modal-post-content">
        <div class="post-header">
          <span class="post-tag">${getTagEmoji(post.tag)} ${post.tag}</span>
          <span class="post-time">${post.time_ago || formatTime(post.created_at)}</span>
        </div>
        <p style="margin-top: 15px; line-height: 1.8;">${escapeHtml(post.content)}</p>
        <div class="post-footer" style="margin-top: 15px;">
          <span class="like-btn" onclick="likePost('${post.id}', this)">
            💬 ${post.likes || 0}
          </span>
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
  } catch (err) {
    alert('加载帖子详情失败');
    console.error('打开帖子失败:', err);
  }
}

// 创建回复HTML
function createReplyHTML(reply) {
  return `
    <div class="reply-item">
      <div class="reply-meta">匿名 · ${formatTime(reply.created_at)}</div>
      <div class="reply-content">${escapeHtml(reply.content)}</div>
    </div>
  `;
}

// 提交回复
async function submitReply(postId) {
  const content = document.getElementById('replyContent').value.trim();

  if (!content) {
    alert('请输入回复内容');
    return;
  }

  try {
    console.log('提交回复:', { postId, content });
    const response = await fetch(`/api/posts/${postId}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });

    const result = await response.json();
    console.log('回复结果:', result);

    if (result.success) {
      document.getElementById('replyContent').value = '';
      // 重新加载帖子详情以更新回复数
      openPost(postId);
      // 重新加载帖子列表以更新回复数显示
      if (currentSearch) {
        searchPosts();
      } else {
        loadPosts();
      }
    } else {
      alert('回复失败：' + (result.error || '未知错误'));
    }
  } catch (err) {
    alert('回复失败，请检查网络连接');
    console.error('提交回复失败:', err);
  }
}

// 点赞帖子
async function likePost(id, btnElement) {
  try {
    console.log('点赞帖子:', id);
    const response = await fetch(`/api/posts/${id}/like`, {
      method: 'POST'
    });

    const result = await response.json();
    console.log('点赞结果:', result);

    if (result.success) {
      // 更新点赞数
      if (btnElement) {
        const count = (result.likes || 0);
        btnElement.innerHTML = `❤️ ${count}`;
        btnElement.classList.add('liked');
      }
      // 重新加载列表
      if (currentSearch) {
        searchPosts();
      } else {
        loadPosts();
      }
    }
  } catch (err) {
    console.error('点赞失败:', err);
  }
}

// 删除帖子
async function deletePost(id) {
  const adminCode = prompt('请输入你的管理码（管理员可用管理员码）：');
  if (!adminCode) return;

  try {
    console.log('删除帖子:', id);
    const response = await fetch(`/api/posts/${id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminCode })
    });

    const result = await response.json();
    console.log('删除结果:', result);

    if (result.success) {
      alert('删除成功');
      closeModal();
      loadPosts();
      loadTags();
    } else {
      alert('删除失败：' + (result.error || '管理码错误'));
    }
  } catch (err) {
    alert('删除失败，请检查网络连接');
    console.error('删除帖子失败:', err);
  }
}

// 切换排序
function changeSort(sort) {
  currentSort = sort;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  event.target.classList.add('active');
  
  // 清除搜索
  currentSearch = '';
  document.getElementById('searchInput').value = '';
  
  loadPosts();
}

// 标签筛选
function filterByTag() {
  currentTag = document.getElementById('tagFilter').value;
  
  // 清除搜索
  currentSearch = '';
  document.getElementById('searchInput').value = '';
  
  loadPosts();
}

// 加载标签列表
async function loadTags() {
  try {
    const response = await fetch('/api/tags');
    const tags = await response.json();

    const tagFilter = document.getElementById('tagFilter');
    const currentValue = tagFilter.value;
    
    // 保留第一个"全部标签"选项
    tagFilter.innerHTML = '<option value="">全部标签</option>';
    
    tags.forEach(tag => {
      const option = document.createElement('option');
      option.value = tag.tag;
      option.textContent = `${getTagEmoji(tag.tag)} ${tag.tag} (${tag.count})`;
      tagFilter.appendChild(option);
    });

    // 恢复之前的选择
    tagFilter.value = currentValue;
  } catch (err) {
    console.error('加载标签失败:', err);
  }
}

// 关闭弹窗
function closeModal() {
  document.getElementById('postModal').style.display = 'none';
}

// 工具函数：格式化时间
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

// 工具函数：获取标签emoji
function getTagEmoji(tag) {
  const emojis = {
    '生活': '🏠',
    '情感': '💕',
    '工作': '💼',
    '学习': '📚',
    '其他': '🌟'
  };
  return emojis[tag] || '🌟';
}

// 工具函数：转义HTML
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 点击弹窗外部关闭
window.onclick = function(event) {
  const modal = document.getElementById('postModal');
  if (event.target == modal) {
    closeModal();
  }
}
