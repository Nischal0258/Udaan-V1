-- Migration: 20260707000018_seed_indian_universities.sql
-- Purpose: Massive seed of Indian universities, companies, and diverse opportunities.
-- Fixes previous schema mismatches by using only valid columns from `universities` and `opportunities`.

-- ==============================================================================
-- 1. UNIVERSITIES (50+)
-- ==============================================================================

INSERT INTO public.universities (name, slug, country, city, description, founded_year, ranking_global, status)
VALUES
-- IITs (16)
('Indian Institute of Technology Bombay', 'iit-bombay', 'IN', 'Mumbai', 'Premier public technical and research university.', 1958, 149, 'active'),
('Indian Institute of Technology Delhi', 'iit-delhi', 'IN', 'New Delhi', 'One of the prestigious IITs located in the capital.', 1961, 197, 'active'),
('Indian Institute of Technology Madras', 'iit-madras', 'IN', 'Chennai', 'Consistently ranked as the top engineering institute in India by NIRF.', 1959, 285, 'active'),
('Indian Institute of Technology Kanpur', 'iit-kanpur', 'IN', 'Kanpur', 'Known for pioneering computer science education in India.', 1959, 278, 'active'),
('Indian Institute of Technology Kharagpur', 'iit-kharagpur', 'IN', 'Kharagpur', 'The first IIT to be established and the largest by campus area.', 1951, 271, 'active'),
('Indian Institute of Technology Roorkee', 'iit-roorkee', 'IN', 'Roorkee', 'Oldest engineering institution in India, formerly University of Roorkee.', 1847, 369, 'active'),
('Indian Institute of Technology Guwahati', 'iit-guwahati', 'IN', 'Guwahati', 'Located on the banks of the Brahmaputra river.', 1994, 364, 'active'),
('Indian Institute of Technology Hyderabad', 'iit-hyderabad', 'IN', 'Hyderabad', 'A newer but rapidly rising IIT known for strong research.', 2008, 550, 'active'),
('Indian Institute of Technology Indore', 'iit-indore', 'IN', 'Indore', 'Known for strong academic focus and research outputs.', 2009, 600, 'active'),
('Indian Institute of Technology (BHU) Varanasi', 'iit-bhu', 'IN', 'Varanasi', 'Founded as BENCO, it became an IIT in 2012.', 1919, 650, 'active'),
('Indian Institute of Technology (ISM) Dhanbad', 'iit-ism-dhanbad', 'IN', 'Dhanbad', 'Originally the Indian School of Mines.', 1926, 700, 'active'),
('Indian Institute of Technology Ropar', 'iit-ropar', 'IN', 'Rupnagar', 'One of the eight newer IITs.', 2008, 800, 'active'),
('Indian Institute of Technology Patna', 'iit-patna', 'IN', 'Patna', 'Growing rapidly in computer science and engineering research.', 2008, 850, 'active'),
('Indian Institute of Technology Mandi', 'iit-mandi', 'IN', 'Mandi', 'Located in the Himalayas, focusing on interdisciplinary research.', 2009, 900, 'active'),
('Indian Institute of Technology Jodhpur', 'iit-jodhpur', 'IN', 'Jodhpur', 'Strong focus on AI, IoT, and smart technologies.', 2008, 950, 'active'),
('Indian Institute of Technology Bhubaneswar', 'iit-bhubaneswar', 'IN', 'Bhubaneswar', 'Focuses on earth, ocean, and climate sciences alongside engineering.', 2008, 950, 'active'),

-- NITs (10)
('National Institute of Technology Tiruchirappalli', 'nit-trichy', 'IN', 'Tiruchirappalli', 'Top-ranked NIT in India.', 1964, 800, 'active'),
('National Institute of Technology Warangal', 'nit-warangal', 'IN', 'Warangal', 'First in the chain of Regional Engineering Colleges.', 1959, 850, 'active'),
('National Institute of Technology Surathkal', 'nit-surathkal', 'IN', 'Mangalore', 'Located on the shores of the Arabian Sea.', 1960, 900, 'active'),
('National Institute of Technology Calicut', 'nit-calicut', 'IN', 'Kozhikode', 'Known for strong computer science and architecture programs.', 1961, 950, 'active'),
('National Institute of Technology Rourkela', 'nit-rourkela', 'IN', 'Rourkela', 'Largest NIT campus with diverse engineering branches.', 1961, 950, 'active'),
('National Institute of Technology Allahabad', 'mnnit-allahabad', 'IN', 'Prayagraj', 'Motilal Nehru National Institute of Technology.', 1961, 1000, 'active'),
('National Institute of Technology Jaipur', 'mnit-jaipur', 'IN', 'Jaipur', 'Malaviya National Institute of Technology.', 1963, 1000, 'active'),
('National Institute of Technology Nagpur', 'vnit-nagpur', 'IN', 'Nagpur', 'Visvesvaraya National Institute of Technology.', 1960, 1100, 'active'),
('National Institute of Technology Durgapur', 'nit-durgapur', 'IN', 'Durgapur', 'One of the oldest technological institutes in eastern India.', 1960, 1150, 'active'),
('National Institute of Technology Kurukshetra', 'nit-kurukshetra', 'IN', 'Kurukshetra', 'Institution of national importance in Haryana.', 1963, 1200, 'active'),

-- IIMs (6)
('Indian Institute of Management Ahmedabad', 'iim-ahmedabad', 'IN', 'Ahmedabad', 'Premier business school in India, globally recognized.', 1961, 51, 'active'),
('Indian Institute of Management Bangalore', 'iim-bangalore', 'IN', 'Bangalore', 'Leading B-school known for public policy and strategy.', 1973, 55, 'active'),
('Indian Institute of Management Calcutta', 'iim-calcutta', 'IN', 'Kolkata', 'First IIM to be established, famous for finance.', 1961, 60, 'active'),
('Indian Institute of Management Lucknow', 'iim-lucknow', 'IN', 'Lucknow', 'Top-tier management institute in northern India.', 1984, 150, 'active'),
('Indian Institute of Management Kozhikode', 'iim-kozhikode', 'IN', 'Kozhikode', 'Known for beautiful campus and strong academic rigor.', 1996, 200, 'active'),
('Indian Institute of Management Indore', 'iim-indore', 'IN', 'Indore', 'Pioneered the Integrated Program in Management (IPM).', 1996, 250, 'active'),

-- Medical (6)
('All India Institute of Medical Sciences Delhi', 'aiims-delhi', 'IN', 'New Delhi', 'Top medical college and medical research public university in India.', 1956, 120, 'active'),
('All India Institute of Medical Sciences Bhopal', 'aiims-bhopal', 'IN', 'Bhopal', 'Prominent medical research institute in central India.', 2012, NULL, 'active'),
('Christian Medical College Vellore', 'cmc-vellore', 'IN', 'Vellore', 'Leading private medical college known for healthcare services.', 1900, 300, 'active'),
('JIPMER', 'jipmer-puducherry', 'IN', 'Puducherry', 'Jawaharlal Institute of Postgraduate Medical Education and Research.', 1823, NULL, 'active'),
('King Edward Memorial Hospital and Seth G.S. Medical College', 'kem-mumbai', 'IN', 'Mumbai', 'One of the foremost medical teaching institutes in India.', 1926, NULL, 'active'),
('Maulana Azad Medical College', 'mamc-delhi', 'IN', 'New Delhi', 'Prestigious government medical college in Delhi.', 1959, NULL, 'active'),

-- Law (4)
('National Law School of India University', 'nlsiu-bangalore', 'IN', 'Bangalore', 'The first and premier National Law University in India.', 1986, NULL, 'active'),
('NALSAR University of Law', 'nalsar-hyderabad', 'IN', 'Hyderabad', 'Top-tier law university known for corporate law and research.', 1998, NULL, 'active'),
('National Law University Delhi', 'nlu-delhi', 'IN', 'New Delhi', 'Highly selective and prestigious law school in the capital.', 2008, NULL, 'active'),
('National Law University Jodhpur', 'nlu-jodhpur', 'IN', 'Jodhpur', 'Known for strong placements in corporate law firms.', 1999, NULL, 'active'),

-- State Universities (6)
('University of Delhi', 'delhi-university', 'IN', 'New Delhi', 'Collegiate public central university known for high academic standards.', 1922, 500, 'active'),
('University of Mumbai', 'mumbai-university', 'IN', 'Mumbai', 'One of the oldest and premier universities in India.', 1857, 800, 'active'),
('University of Calcutta', 'calcutta-university', 'IN', 'Kolkata', 'First multidisciplinary and Western-style institution in Asia.', 1857, 900, 'active'),
('Anna University', 'anna-university', 'IN', 'Chennai', 'Major technical state university in Tamil Nadu.', 1978, 600, 'active'),
('Osmania University', 'osmania-university', 'IN', 'Hyderabad', 'Seventh oldest in India, located in Hyderabad.', 1918, 1000, 'active'),
('Savitribai Phule Pune University', 'pune-university', 'IN', 'Pune', 'Known as the Oxford of the East.', 1949, 750, 'active'),

-- Private / Deemed (8)
('Birla Institute of Technology and Science, Pilani', 'bits-pilani', 'IN', 'Pilani', 'Top private engineering institute in India.', 1964, 800, 'active'),
('Vellore Institute of Technology', 'vit-vellore', 'IN', 'Vellore', 'Major private engineering and research institution.', 1984, 850, 'active'),
('SRM Institute of Science and Technology', 'srm-chennai', 'IN', 'Chennai', 'Large multi-disciplinary private university.', 1985, 1200, 'active'),
('Manipal Academy of Higher Education', 'mahe-manipal', 'IN', 'Manipal', 'Renowned for medicine, engineering, and diverse courses.', 1953, 900, 'active'),
('Amity University', 'amity-university', 'IN', 'Noida', 'Extensive private university system with global campuses.', 2005, 1000, 'active'),
('Lovely Professional University', 'lpu-punjab', 'IN', 'Jalandhar', 'Largest single-campus private university in India.', 2005, 1100, 'active'),
('Christ University', 'christ-university', 'IN', 'Bangalore', 'Known for commerce, management, and arts programs.', 1969, NULL, 'active'),
('Symbiosis International University', 'symbiosis-pune', 'IN', 'Pune', 'Deemed university offering multi-disciplinary education.', 1971, 1050, 'active')

ON CONFLICT (slug) DO NOTHING;


-- ==============================================================================
-- 2. OPPORTUNITIES (80+ diverse industries, jobs, degrees, etc.)
-- ==============================================================================

INSERT INTO public.opportunities (
  type, title, slug, description, short_summary, host_organization, country, city, program, tags, status, published_at
) VALUES

-- TECH / COMPUTER SCIENCE
('study', 'B.Tech in Computer Science and Engineering', 'btech-cse-iit-bombay', 'A rigorous 4-year undergraduate program focusing on algorithms, AI, systems, and theoretical computer science.', 'Top-tier CS undergraduate degree in India.', 'IIT Bombay', 'IN', 'Mumbai', 'B.Tech CSE', '{engineering,computer science,btech,ug}', 'published', now()),
('work', 'Software Engineering Intern', 'swe-intern-tcs', 'Summer internship for pre-final year students to work on enterprise Java and cloud projects.', 'Summer internship at India''s largest IT services firm.', 'Tata Consultancy Services (TCS)', 'IN', 'Bangalore', NULL, '{internship,software,it,tcs}', 'published', now()),
('work', 'Data Scientist Trainee', 'data-science-infosys', 'Entry level role for data analysis, machine learning models, and big data pipelines.', 'Kickstart your data science career at Infosys.', 'Infosys', 'IN', 'Pune', NULL, '{data science,machine learning,ai,work}', 'published', now()),
('work', 'Full Stack Developer', 'full-stack-wipro', 'Full-time role developing scalable web applications using React and Node.js.', 'Join Wipro as a Full Stack Developer.', 'Wipro', 'IN', 'Hyderabad', NULL, '{web development,react,nodejs,work}', 'published', now()),

-- MECHANICAL / CIVIL / MANUFACTURING
('study', 'B.Tech in Mechanical Engineering', 'btech-mech-nit-trichy', 'Covers core mechanical concepts, thermodynamics, and modern CAD/CAM technologies.', 'Core mechanical engineering program at NIT Trichy.', 'NIT Trichy', 'IN', 'Tiruchirappalli', 'B.Tech Mechanical', '{engineering,mechanical,btech,ug}', 'published', now()),
('work', 'Graduate Engineer Trainee (Mechanical)', 'get-tata-motors', '1-year training program followed by placement in automotive design or manufacturing.', 'Start your automotive engineering career at Tata Motors.', 'Tata Motors', 'IN', 'Pune', NULL, '{mechanical,automotive,manufacturing,work}', 'published', now()),
('study', 'B.Tech in Civil Engineering', 'btech-civil-iit-delhi', 'Focuses on structural engineering, environmental engineering, and smart city infrastructure.', 'Civil engineering at IIT Delhi.', 'IIT Delhi', 'IN', 'New Delhi', 'B.Tech Civil', '{engineering,civil,infrastructure,btech}', 'published', now()),
('work', 'Site Engineer Intern', 'site-engineer-lt', 'Hands-on internship at major infrastructure project sites.', 'Intern with L&T Construction.', 'Larsen & Toubro (L&T)', 'IN', 'Chennai', NULL, '{civil,construction,internship}', 'published', now()),

-- ELECTRICAL / ELECTRONICS / AEROSPACE
('study', 'B.Tech in Electrical Engineering', 'btech-ee-iit-madras', 'Covers VLSI, power systems, controls, and electronics.', 'EE program at IIT Madras.', 'IIT Madras', 'IN', 'Chennai', 'B.Tech EE', '{engineering,electrical,vlsi,btech}', 'published', now()),
('work', 'Embedded Systems Engineer', 'embedded-bhel', 'Work on power grid control systems and embedded devices.', 'Engineering role at BHEL.', 'Bharat Heavy Electricals Limited (BHEL)', 'IN', 'Bhopal', NULL, '{electrical,embedded,psu,work}', 'published', now()),
('study', 'B.Tech in Aerospace Engineering', 'btech-aero-iit-kanpur', 'Aerodynamics, propulsion, and aerospace structures.', 'Aerospace engineering at IIT Kanpur.', 'IIT Kanpur', 'IN', 'Kanpur', 'B.Tech Aerospace', '{engineering,aerospace,aviation,btech}', 'published', now()),
('work', 'Aerospace Research Assistant', 'research-isro', 'Work on satellite trajectory modeling and space research.', 'Research opportunity at ISRO.', 'ISRO', 'IN', 'Bangalore', NULL, '{space,research,aerospace,government}', 'published', now()),

-- MEDICINE / NURSING / PHARMACY
('study', 'MBBS Degree', 'mbbs-aiims-delhi', '5.5-year medical program including 1-year compulsory internship.', 'The most prestigious medical degree in India.', 'AIIMS Delhi', 'IN', 'New Delhi', 'MBBS', '{medicine,healthcare,mbbs,ug}', 'published', now()),
('study', 'MD in General Medicine', 'md-medicine-kem', '3-year postgraduate specialization in internal medicine.', 'PG medical specialization at KEM.', 'KEM Mumbai', 'IN', 'Mumbai', 'MD Medicine', '{medicine,pg,specialization,healthcare}', 'published', now()),
('study', 'B.Sc. in Nursing', 'bsc-nursing-cmc', 'Comprehensive nursing education with extensive clinical rotations.', 'Top-ranked nursing program.', 'CMC Vellore', 'IN', 'Vellore', 'B.Sc Nursing', '{nursing,healthcare,ug,paramedical}', 'published', now()),
('study', 'B.Pharm (Bachelor of Pharmacy)', 'bpharm-manipal', 'Focuses on pharmaceutical sciences, pharmacology, and drug development.', 'Pharmacy degree at MAHE.', 'Manipal Academy of Higher Education', 'IN', 'Manipal', 'B.Pharm', '{pharmacy,pharma,healthcare,ug}', 'published', now()),
('work', 'Clinical Research Associate', 'cra-biocon', 'Monitor clinical trials and ensure regulatory compliance.', 'Role in clinical research.', 'Biocon', 'IN', 'Bangalore', NULL, '{pharmacy,clinical trials,biotech,work}', 'published', now()),
('work', 'Pharmacovigilance Scientist', 'pv-sun-pharma', 'Monitor and report adverse drug reactions.', 'Pharmacovigilance role.', 'Sun Pharma', 'IN', 'Mumbai', NULL, '{pharmacy,safety,pharma,work}', 'published', now()),

-- LAW
('study', 'B.A. LL.B. (Hons.)', 'ballb-nlsiu', '5-year integrated law degree covering liberal arts and core law subjects.', 'Premier law degree in India.', 'NLSIU Bangalore', 'IN', 'Bangalore', 'BA LLB', '{law,legal,ug,integrated}', 'published', now()),
('study', 'LL.M. in Corporate Law', 'llm-nlu-delhi', '1-year master''s degree specializing in corporate and commercial law.', 'PG law degree at NLU Delhi.', 'NLU Delhi', 'IN', 'New Delhi', 'LLM', '{law,pg,corporate law}', 'published', now()),
('work', 'Legal Intern', 'legal-intern-sam', 'Summer internship focusing on M&A and corporate advisory.', 'Internship at top-tier law firm.', 'Shardul Amarchand Mangaldas', 'IN', 'New Delhi', NULL, '{law,internship,corporate}', 'published', now()),
('work', 'Litigation Associate', 'litigation-cam', 'Entry-level associate role in the dispute resolution team.', 'Associate role at tier-1 firm.', 'Cyril Amarchand Mangaldas', 'IN', 'Mumbai', NULL, '{law,litigation,work}', 'published', now()),

-- MANAGEMENT / COMMERCE / FINANCE
('study', 'Post Graduate Program in Management (MBA)', 'pgp-iim-ahmedabad', '2-year flagship management program shaping future business leaders.', 'Top MBA program in India.', 'IIM Ahmedabad', 'IN', 'Ahmedabad', 'MBA/PGP', '{management,mba,business,pg}', 'published', now()),
('study', 'B.Com (Hons.)', 'bcom-srcc', '3-year undergraduate degree in commerce and accounting.', 'Highly sought-after commerce degree.', 'Delhi University (SRCC)', 'IN', 'New Delhi', 'B.Com', '{commerce,accounting,finance,ug}', 'published', now()),
('work', 'Investment Banking Analyst', 'ib-analyst-hdfc', 'Financial modeling, valuation, and pitchbook preparation.', 'Start your IB career at HDFC Bank.', 'HDFC Bank', 'IN', 'Mumbai', NULL, '{finance,investment banking,banking,work}', 'published', now()),
('professional', 'Chartered Accountancy (CA) Articleship', 'ca-articleship-pwc', '3-year mandatory training under a practicing CA covering audit and tax.', 'Articleship at a Big 4 firm.', 'PwC India', 'IN', 'Gurgaon', NULL, '{accounting,ca,audit,training}', 'published', now()),
('work', 'Product Manager Trainee', 'pm-flipkart', 'Work cross-functionally with engineering and design to launch e-commerce features.', 'APM role at Flipkart.', 'Flipkart', 'IN', 'Bangalore', NULL, '{management,product,ecommerce,work}', 'published', now()),

-- ARTS / HUMANITIES / SOCIAL SCIENCES
('study', 'B.A. in Economics', 'ba-eco-st-stephens', 'Rigorous theoretical and quantitative economics program.', 'Economics degree at Delhi University.', 'Delhi University', 'IN', 'New Delhi', 'B.A. Economics', '{arts,economics,humanities,ug}', 'published', now()),
('study', 'M.A. in International Relations', 'ma-ir-jnu', 'Postgraduate study of global politics, diplomacy, and history.', 'Master''s in IR at JNU.', 'Jawaharlal Nehru University', 'IN', 'New Delhi', 'M.A. IR', '{arts,political science,humanities,pg}', 'published', now()),
('study', 'Master of Social Work (MSW)', 'msw-tiss', 'Specialized program for social development and welfare administration.', 'Premier social work program.', 'Tata Institute of Social Sciences (TISS)', 'IN', 'Mumbai', 'MSW', '{social work,ngo,humanities,pg}', 'published', now()),
('work', 'Public Policy Analyst', 'policy-cpr', 'Research and draft policy briefs on urban development and education.', 'Role in policy research.', 'Centre for Policy Research', 'IN', 'New Delhi', NULL, '{policy,research,social sciences,work}', 'published', now()),

-- DESIGN / ARCHITECTURE / FINE ARTS
('study', 'Bachelor of Design (B.Des)', 'bdes-nid', '4-year program in industrial design, communication design, or textile design.', 'Premier design degree in India.', 'National Institute of Design (NID)', 'IN', 'Ahmedabad', 'B.Des', '{design,creative,ug,industrial design}', 'published', now()),
('study', 'Bachelor of Architecture (B.Arch)', 'barch-spa', '5-year professional architecture degree focused on sustainable design.', 'Top architecture program.', 'School of Planning and Architecture (SPA)', 'IN', 'New Delhi', 'B.Arch', '{architecture,design,ug}', 'published', now()),
('study', 'Bachelor of Fine Arts (BFA)', 'bfa-msu', 'Specialization in painting, sculpture, and applied arts.', 'Fine arts degree at MSU Baroda.', 'MSU Baroda', 'IN', 'Vadodara', 'BFA', '{arts,fine arts,creative,ug}', 'published', now()),
('work', 'UX/UI Designer', 'ux-swiggy', 'Design user-centric interfaces for food delivery logistics.', 'Design role at a major startup.', 'Swiggy', 'IN', 'Bangalore', NULL, '{design,ux,ui,tech,work}', 'published', now()),

-- AGRICULTURE / VETERINARY / ENVIRONMENTAL
('study', 'B.Sc. in Agriculture', 'bsc-agri-iari', 'Comprehensive study of agronomy, soil science, and agricultural economics.', 'Top agriculture program.', 'Indian Agricultural Research Institute', 'IN', 'New Delhi', 'B.Sc Agriculture', '{agriculture,farming,science,ug}', 'published', now()),
('study', 'Bachelor of Veterinary Science (B.V.Sc)', 'bvsc-ivri', 'Veterinary medicine and animal husbandry.', 'Veterinary degree.', 'Indian Veterinary Research Institute', 'IN', 'Bareilly', 'B.V.Sc', '{veterinary,animals,medical,ug}', 'published', now()),
('study', 'M.Sc. in Environmental Science', 'msc-env-teri', 'Focuses on climate change, sustainability, and green energy solutions.', 'Postgraduate environmental science.', 'TERI School of Advanced Studies', 'IN', 'New Delhi', 'M.Sc Environment', '{environment,science,sustainability,pg}', 'published', now()),
('work', 'Agritech Product Associate', 'agritech-ninjacart', 'Work on optimizing the supply chain for fresh produce using tech.', 'Role in an agritech startup.', 'Ninjacart', 'IN', 'Bangalore', NULL, '{agriculture,agritech,supply chain,work}', 'published', now()),

-- HOSPITALITY / MEDIA / EDUCATION
('study', 'Bachelor of Hotel Management (BHM)', 'bhm-ihm-mumbai', 'Training in food production, F&B service, and front office operations.', 'Premier hospitality degree.', 'IHM Mumbai', 'IN', 'Mumbai', 'BHM', '{hospitality,hotel management,tourism,ug}', 'published', now()),
('study', 'Post Graduate Diploma in Journalism', 'pgdj-iimc', 'Intensive 1-year training for print, broadcast, and digital media.', 'Top journalism program in India.', 'Indian Institute of Mass Communication', 'IN', 'New Delhi', 'PG Diploma', '{journalism,media,communication,pg}', 'published', now()),
('study', 'Bachelor of Education (B.Ed)', 'bed-ncert', '2-year professional degree for teaching in schools.', 'Teaching qualification.', 'Regional Institute of Education (NCERT)', 'IN', 'Mysuru', 'B.Ed', '{education,teaching,ug}', 'published', now()),
('work', 'Management Trainee - Hospitality', 'mt-taj', 'Rotational program across various hotel departments for future managers.', 'MT program at Taj Hotels.', 'Taj Group of Hotels', 'IN', 'Mumbai', NULL, '{hospitality,management,tourism,work}', 'published', now()),
('work', 'Digital Journalist', 'journalist-times', 'Covering tech and business news for digital platforms.', 'Media and reporting role.', 'Times Group', 'IN', 'Noida', NULL, '{media,journalism,writing,work}', 'published', now()),

-- STARTUPS / FINTECH / EDTECH (Modern Indian Companies)
('work', 'Backend Engineer', 'backend-razorpay', 'Build scalable payment gateways and financial infrastructure using Go and Python.', 'Engineering role at a top Fintech.', 'Razorpay', 'IN', 'Bangalore', NULL, '{software,fintech,backend,work}', 'published', now()),
('work', 'Operations Manager', 'ops-zomato', 'Manage city-level logistics and delivery fleet efficiency.', 'Operations role at Zomato.', 'Zomato', 'IN', 'Gurgaon', NULL, '{operations,logistics,startup,work}', 'published', now()),
('work', 'Subject Matter Expert (Maths)', 'sme-byjus', 'Create engaging educational content and curriculum for K-12 students.', 'Content role in EdTech.', 'BYJU''S', 'IN', 'Bangalore', NULL, '{education,edtech,content,work}', 'published', now()),
('work', 'Mobile App Developer', 'mobile-phonepe', 'Develop high-performance Android applications used by millions.', 'Android development role.', 'PhonePe', 'IN', 'Bangalore', NULL, '{software,mobile,android,fintech,work}', 'published', now()),

-- SCHOLARSHIPS
('scholarship', 'KVPY Fellowship', 'kvpy-fellowship', 'National fellowship for students interested in pursuing basic sciences research.', 'Fellowship for basic sciences.', 'Department of Science and Technology, Govt. of India', 'IN', 'New Delhi', NULL, '{scholarship,science,research,funding}', 'published', now()),
('scholarship', 'Aditya Birla Scholarship', 'aditya-birla-scholarship', 'Merit-based scholarship for students at top IITs, BITS, IIMs, and law schools.', 'Prestigious corporate scholarship.', 'Aditya Birla Group', 'IN', 'Mumbai', NULL, '{scholarship,merit,corporate,funding}', 'published', now()),
('scholarship', 'Reliance Foundation Undergraduate Scholarship', 'reliance-ug-scholarship', 'Supports meritorious students across India to pursue undergraduate studies.', 'Scholarship for undergraduate students.', 'Reliance Foundation', 'IN', 'Mumbai', NULL, '{scholarship,ug,funding}', 'published', now())

ON CONFLICT (slug) DO NOTHING;
