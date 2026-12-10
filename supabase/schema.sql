CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'staff', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.create_campuscare_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, role)
  VALUES (
    NEW.id,
    LEFT(COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'name', ''), SPLIT_PART(NEW.email, '@', 1), 'Campus member'), 120),
    CASE
      WHEN NEW.raw_user_meta_data ->> 'role' IN ('student', 'staff')
        THEN NEW.raw_user_meta_data ->> 'role'
      ELSE 'student'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_campuscare ON auth.users;
CREATE TRIGGER on_auth_user_created_campuscare
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_campuscare_profile();

CREATE OR REPLACE FUNCTION public.campuscare_is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.campuscare_is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.campuscare_is_admin() TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.posts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  post_type VARCHAR(8) NOT NULL CHECK (post_type IN ('LOST', 'FOUND')),
  description TEXT NOT NULL,
  location VARCHAR(200) NOT NULL,
  item_date DATE NOT NULL,
  image_url TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.comments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id BIGINT NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comment_text VARCHAR(2000) NOT NULL CHECK (char_length(trim(comment_text)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_text VARCHAR(4000) NOT NULL CHECK (char_length(trim(message_text)) > 0),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (sender_id <> receiver_id)
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description VARCHAR(4000) NOT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS posts_status_created_at_idx ON public.posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_type_category_idx ON public.posts (post_type, category);
CREATE INDEX IF NOT EXISTS comments_post_created_at_idx ON public.comments (post_id, created_at DESC);
CREATE INDEX IF NOT EXISTS comments_user_created_at_idx ON public.comments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_sender_receiver_created_at_idx ON public.messages (sender_id, receiver_id, created_at);
CREATE INDEX IF NOT EXISTS messages_receiver_unread_idx ON public.messages (receiver_id, is_read) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS announcements_created_at_idx ON public.announcements (created_at DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view campus profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view campus profiles"
  ON public.profiles FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "Anyone can view published posts" ON public.posts;
CREATE POLICY "Anyone can view published posts"
  ON public.posts FOR SELECT TO anon, authenticated
  USING (status = 'PUBLISHED' OR (auth.uid() IS NOT NULL AND public.campuscare_is_admin()));
DROP POLICY IF EXISTS "Admins can create posts" ON public.posts;
CREATE POLICY "Admins can create posts"
  ON public.posts FOR INSERT TO authenticated
  WITH CHECK (public.campuscare_is_admin() AND created_by = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Admins can update posts" ON public.posts;
CREATE POLICY "Admins can update posts"
  ON public.posts FOR UPDATE TO authenticated
  USING (public.campuscare_is_admin())
  WITH CHECK (public.campuscare_is_admin());
DROP POLICY IF EXISTS "Admins can delete posts" ON public.posts;
CREATE POLICY "Admins can delete posts"
  ON public.posts FOR DELETE TO authenticated USING (public.campuscare_is_admin());

DROP POLICY IF EXISTS "Members can view comments on visible posts" ON public.comments;
CREATE POLICY "Members can view comments on visible posts"
  ON public.comments FOR SELECT TO authenticated
  USING (
    public.campuscare_is_admin()
    OR EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'PUBLISHED')
  );
DROP POLICY IF EXISTS "Students and staff can comment on published posts" ON public.comments;
CREATE POLICY "Students and staff can comment on published posts"
  ON public.comments FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())) IN ('student', 'staff')
    AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'PUBLISHED')
  );
DROP POLICY IF EXISTS "Admins can delete comments" ON public.comments;
CREATE POLICY "Admins can delete comments"
  ON public.comments FOR DELETE TO authenticated USING (public.campuscare_is_admin());
DROP POLICY IF EXISTS "Users can view their own comments" ON public.comments;
CREATE POLICY "Users can view their own comments"
  ON public.comments FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Conversation participants and admins can view messages" ON public.messages;
CREATE POLICY "Conversation participants and admins can view messages"
  ON public.messages FOR SELECT TO authenticated
  USING (sender_id = (SELECT auth.uid()) OR receiver_id = (SELECT auth.uid()) OR public.campuscare_is_admin());
DROP POLICY IF EXISTS "Campus members can message admins and admins can reply" ON public.messages;
CREATE POLICY "Campus members can message admins and admins can reply"
  ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND (
      (
        (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())) IN ('student', 'staff')
        AND (SELECT role FROM public.profiles WHERE id = receiver_id) = 'admin'
      )
      OR (
        (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())) = 'admin'
        AND (SELECT role FROM public.profiles WHERE id = receiver_id) IN ('student', 'staff')
      )
    )
  );
DROP POLICY IF EXISTS "Recipients can mark messages as read" ON public.messages;
CREATE POLICY "Recipients can mark messages as read"
  ON public.messages FOR UPDATE TO authenticated
  USING (receiver_id = (SELECT auth.uid()))
  WITH CHECK (receiver_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can view announcements" ON public.announcements;
CREATE POLICY "Authenticated users can view announcements"
  ON public.announcements FOR SELECT TO authenticated USING (TRUE);
DROP POLICY IF EXISTS "Admins can publish announcements" ON public.announcements;
CREATE POLICY "Admins can publish announcements"
  ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (public.campuscare_is_admin() AND created_by = (SELECT auth.uid()));

GRANT SELECT ON public.profiles TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;
GRANT SELECT ON public.posts TO anon;
GRANT SELECT, INSERT, DELETE ON public.comments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;
REVOKE UPDATE ON public.messages FROM authenticated;
GRANT UPDATE (is_read) ON public.messages TO authenticated;
GRANT SELECT, INSERT ON public.announcements TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('post-images', 'post-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "CampusCare post images are public" ON storage.objects;
CREATE POLICY "CampusCare post images are public"
  ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'post-images');
DROP POLICY IF EXISTS "Admins can upload post images" ON storage.objects;
CREATE POLICY "Admins can upload post images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'post-images' AND public.campuscare_is_admin());
DROP POLICY IF EXISTS "Admins can update post images" ON storage.objects;
CREATE POLICY "Admins can update post images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'post-images' AND public.campuscare_is_admin())
  WITH CHECK (bucket_id = 'post-images' AND public.campuscare_is_admin());
DROP POLICY IF EXISTS "Admins can delete post images" ON storage.objects;
CREATE POLICY "Admins can delete post images"
  ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'post-images' AND public.campuscare_is_admin());

-- After creating the first user in Supabase Auth, promote only that account:
-- UPDATE public.profiles SET role = 'admin'
-- WHERE id = (SELECT id FROM auth.users WHERE email = 'your-admin-email@example.com');
