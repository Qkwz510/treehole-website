-- 树洞论坛 - Supabase 数据库建表脚本
-- 在 Supabase 控制台 → SQL Editor 中执行

-- 1. 帖子表
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT '其他',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  likes INTEGER DEFAULT 0,
  admin_code TEXT NOT NULL
);

-- 2. 回复表
CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE
);

-- 3. 创建索引加速查询
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_likes ON posts(likes DESC);
CREATE INDEX IF NOT EXISTS idx_posts_tag ON posts(tag);
CREATE INDEX IF NOT EXISTS idx_replies_post_id ON replies(post_id);

-- 4. 开启 RLS (Row Level Security)
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE replies ENABLE ROW LEVEL SECURITY;

-- 5. 允许匿名用户读写（树洞是公开论坛）
CREATE POLICY "允许匿名读取帖子" ON posts FOR SELECT USING (true);
CREATE POLICY "允许匿名插入帖子" ON posts FOR INSERT WITH CHECK (true);
CREATE POLICY "允许匿名更新帖子" ON posts FOR UPDATE USING (true);
CREATE POLICY "允许匿名删除帖子" ON posts FOR DELETE USING (true);

CREATE POLICY "允许匿名读取回复" ON replies FOR SELECT USING (true);
CREATE POLICY "允许匿名插入回复" ON replies FOR INSERT WITH CHECK (true);
CREATE POLICY "允许匿名删除回复" ON replies FOR DELETE USING (true);
