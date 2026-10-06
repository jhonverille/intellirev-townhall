-- Create Custom Types
CREATE TYPE user_role AS ENUM ('admin', 'employee');
CREATE TYPE marketplace_status AS ENUM ('available', 'sold', 'hidden');
CREATE TYPE content_type AS ENUM ('movie', 'game');

-- Profiles Table
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  role user_role DEFAULT 'employee',
  balance NUMERIC DEFAULT 1000 CHECK (balance >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone." ON public.profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can edit their own profiles." ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Internal Content (Movies/Games)
CREATE TABLE public.internal_content (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  content_type content_type NOT NULL,
  price NUMERIC NOT NULL CHECK (price >= 0),
  thumbnail_url TEXT,
  content_url TEXT NOT NULL, -- Storage path or URL
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Marketplace Items (Employee items)
CREATE TABLE public.marketplace_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_id UUID REFERENCES public.profiles(id) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC NOT NULL CHECK (price >= 0),
  image_url TEXT,
  status marketplace_status DEFAULT 'available',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Purchases (Links users to internal content)
CREATE TABLE public.purchases (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  content_id UUID REFERENCES public.internal_content(id) NOT NULL,
  amount_paid NUMERIC NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, content_id)
);

-- Ledger (Transaction History)
CREATE TABLE public.ledger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  amount NUMERIC NOT NULL,
  transaction_type TEXT NOT NULL, -- 'purchase', 'reward', 'sale', 'transfer'
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to create profile when auth.user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, role)
  VALUES (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url', COALESCE((new.raw_user_meta_data->>'role')::user_role, 'employee'));
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Enable RLS for other tables
ALTER TABLE public.internal_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger ENABLE ROW LEVEL SECURITY;

-- Select Policies
CREATE POLICY "Anyone can view internal content" ON public.internal_content FOR SELECT USING (true);
CREATE POLICY "Admins can manage internal content" ON public.internal_content FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Anyone can view available marketplace items" ON public.marketplace_items FOR SELECT USING (status = 'available');
CREATE POLICY "Users can manage their own marketplace items" ON public.marketplace_items FOR ALL USING (seller_id = auth.uid());

CREATE POLICY "Users can view their own purchases" ON public.purchases FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can view their own ledger" ON public.ledger FOR SELECT USING (user_id = auth.uid());
;
