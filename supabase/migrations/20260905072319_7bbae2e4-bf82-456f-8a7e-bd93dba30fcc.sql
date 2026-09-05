CREATE TYPE public.app_role AS ENUM ('admin', 'staff');

CREATE TABLE public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text,
    email text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid());

CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role public.app_role NOT NULL,
    UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE TABLE public.patients (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name text NOT NULL,
    phone text,
    email text,
    date_of_birth date,
    address text,
    medical_history text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.patients TO authenticated;
GRANT ALL ON public.patients TO service_role;

ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage patients"
ON public.patients FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE TABLE public.doctors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name text NOT NULL,
    specialty text NOT NULL,
    phone text,
    email text,
    bio text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.doctors TO authenticated;
GRANT ALL ON public.doctors TO service_role;

ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage doctors"
ON public.doctors FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE TABLE public.appointments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
    doctor_id uuid REFERENCES public.doctors(id) ON DELETE CASCADE NOT NULL,
    scheduled_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage appointments"
ON public.appointments FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE TABLE public.prescriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
    doctor_id uuid REFERENCES public.doctors(id) ON DELETE SET NULL,
    medication text NOT NULL,
    dosage text NOT NULL,
    instructions text,
    created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prescriptions TO authenticated;
GRANT ALL ON public.prescriptions TO service_role;

ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage prescriptions"
ON public.prescriptions FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE TABLE public.invoices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE NOT NULL,
    amount numeric(10, 2) NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
    due_date date,
    description text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage invoices"
ON public.invoices FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER patients_updated_at
BEFORE UPDATE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER doctors_updated_at
BEFORE UPDATE ON public.doctors
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER appointments_updated_at
BEFORE UPDATE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER invoices_updated_at
BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.doctors (full_name, specialty, phone, email, bio)
VALUES
    ('Dr. Priya Sharma', 'General Medicine', '+91 98765 43210', 'priya.sharma@clinic.in', 'Experienced general physician with 12 years of practice.'),
    ('Dr. Amit Landge', 'Cardiology', '+91 98765 43211', 'amit.landge@clinic.in', 'Consultant cardiologist specializing in preventive cardiac care.'),
    ('Dr. Sunita Patil', 'Pediatrics', '+91 98765 43212', 'sunita.patil@clinic.in', 'Pediatrician focused on child wellness and vaccinations.');

INSERT INTO public.patients (full_name, phone, email, date_of_birth, address, medical_history)
VALUES
    ('Rahul Verma', '+91 91234 56789', 'rahul.verma@email.com', '1988-03-15', 'Mumbai, Maharashtra', 'Hypertension, controlled with medication.'),
    ('Anita Desai', '+91 92345 67890', 'anita.desai@email.com', '1992-07-22', 'Pune, Maharashtra', 'No known allergies.'),
    ('Vikram Rao', '+91 93456 78901', 'vikram.rao@email.com', '1975-11-05', 'Bangalore, Karnataka', 'Type 2 diabetes.'),
    ('Neha Kapoor', '+91 94567 89012', 'neha.kapoor@email.com', '2001-01-30', 'Delhi, NCR', 'Asthma, occasional inhaler use.');

INSERT INTO public.appointments (patient_id, doctor_id, scheduled_at, status, notes)
SELECT
    p.id,
    d.id,
    now() + (random() * 5 || ' days')::interval + (random() * 8 || ' hours')::interval,
    (ARRAY['scheduled', 'scheduled', 'completed', 'cancelled'])[floor(random() * 4) + 1],
    'Routine check-up'
FROM public.patients p
CROSS JOIN public.doctors d
LIMIT 6;

INSERT INTO public.prescriptions (patient_id, doctor_id, medication, dosage, instructions)
SELECT
    p.id,
    d.id,
    'Paracetamol 500mg',
    '1 tablet twice daily',
    'Take after meals for 5 days.'
FROM public.patients p
JOIN public.doctors d ON d.specialty = 'General Medicine'
LIMIT 2;

INSERT INTO public.invoices (patient_id, amount, status, due_date, description)
SELECT
    p.id,
    (random() * 2000 + 500)::numeric(10,2),
    (ARRAY['pending', 'paid', 'overdue'])[floor(random() * 3) + 1],
    now()::date + (random() * 30)::int,
    'Consultation and tests'
FROM public.patients p
LIMIT 4;