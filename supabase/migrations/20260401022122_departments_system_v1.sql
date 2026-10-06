-- ============================================
-- DEPARTMENTS SYSTEM
-- ============================================

-- 1. departments table
CREATE TABLE IF NOT EXISTS public.departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    head_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    color TEXT DEFAULT '#3b82f6',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. department_members junction table
CREATE TABLE IF NOT EXISTS public.department_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('head', 'member')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(department_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_dept_members_user ON public.department_members(user_id);
CREATE INDEX IF NOT EXISTS idx_dept_members_dept ON public.department_members(department_id);
CREATE INDEX IF NOT EXISTS idx_dept_members_status ON public.department_members(status);

-- ============================================
-- RLS POLICIES
-- ============================================

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;

-- departments: everyone can read active ones
DROP POLICY IF EXISTS "Anyone can view active departments" ON public.departments;
CREATE POLICY "Anyone can view active departments" ON public.departments
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- departments: only admins can insert/update/delete
DROP POLICY IF EXISTS "Admins can manage departments" ON public.departments;
CREATE POLICY "Admins can manage departments" ON public.departments
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- department_members: all auth users can read
DROP POLICY IF EXISTS "Anyone can view members" ON public.department_members;
CREATE POLICY "Anyone can view members" ON public.department_members
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- department_members: users can insert their own pending request
DROP POLICY IF EXISTS "Users can request to join" ON public.department_members;
CREATE POLICY "Users can request to join" ON public.department_members
    FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'pending');

-- department_members: department heads can approve/reject/remove members in their dept
DROP POLICY IF EXISTS "Heads can manage members" ON public.department_members;
CREATE POLICY "Heads can manage members" ON public.department_members
    FOR ALL USING (
        -- Is the current user the head of this department?
        EXISTS (
            SELECT 1 FROM public.department_members dm
            WHERE dm.department_id = department_members.department_id
              AND dm.user_id = auth.uid()
              AND dm.role = 'head'
              AND dm.status = 'accepted'
        )
        OR
        -- Or a global admin?
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- users can delete their own membership (leave department)
DROP POLICY IF EXISTS "Users can leave departments" ON public.department_members;
CREATE POLICY "Users can leave departments" ON public.department_members
    FOR DELETE USING (auth.uid() = user_id);

-- ============================================
-- TRIGGERS
-- ============================================

-- Sync profiles.department when membership is accepted/removed
CREATE OR REPLACE FUNCTION public.sync_profile_department()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'UPDATE' AND NEW.status = 'accepted') THEN
        UPDATE public.profiles
        SET department = (SELECT name FROM public.departments WHERE id = NEW.department_id)
        WHERE id = NEW.user_id;
    ELSIF (TG_OP = 'DELETE') THEN
        -- Only clear if they were accepted
        IF (OLD.status = 'accepted') THEN
            UPDATE public.profiles SET department = NULL WHERE id = OLD.user_id;
        END IF;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_sync_profile_department ON public.department_members;
CREATE TRIGGER tr_sync_profile_department
AFTER INSERT OR UPDATE OR DELETE ON public.department_members
FOR EACH ROW EXECUTE FUNCTION public.sync_profile_department();

-- Notify department head when someone requests to join
CREATE OR REPLACE FUNCTION public.notify_on_dept_request()
RETURNS TRIGGER AS $$
DECLARE
    head_user_id UUID;
    requester_name TEXT;
    dept_name TEXT;
BEGIN
    IF (TG_OP = 'INSERT' AND NEW.status = 'pending') THEN
        SELECT head_id INTO head_user_id FROM public.departments WHERE id = NEW.department_id;
        SELECT full_name INTO requester_name FROM public.profiles WHERE id = NEW.user_id;
        SELECT name INTO dept_name FROM public.departments WHERE id = NEW.department_id;

        IF head_user_id IS NOT NULL AND head_user_id != NEW.user_id THEN
            INSERT INTO public.notifications (user_id, type, message, source_id)
            VALUES (head_user_id, 'dept_request', requester_name || ' requested to join ' || dept_name, NEW.id);
        END IF;
    ELSIF (TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status = 'pending') THEN
        SELECT name INTO dept_name FROM public.departments WHERE id = NEW.department_id;
        INSERT INTO public.notifications (user_id, type, message, source_id)
        VALUES (NEW.user_id, 'dept_accepted', 'You have been approved to join ' || dept_name || '!', NEW.id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_notify_dept_request ON public.department_members;
CREATE TRIGGER tr_notify_dept_request
AFTER INSERT OR UPDATE ON public.department_members
FOR EACH ROW EXECUTE FUNCTION public.notify_on_dept_request();

-- Make sure notifications display dept icons too (no schema change needed, handled in UI by type)
;
