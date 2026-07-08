-- Migration: 20260707000019_seed_indian_opportunities_pt2.sql
-- Purpose: Additional 40+ opportunities across vast Indian industries to hit the 80+ target.

INSERT INTO public.opportunities (
  type, title, slug, description, short_summary, host_organization, country, city, program, tags, status, published_at
) VALUES

-- HEALTHCARE / PHARMA (More)
('work', 'Medical Officer', 'mo-apollo', 'Provide clinical care and manage patient records in a top-tier hospital.', 'Medical role at Apollo Hospitals.', 'Apollo Hospitals', 'IN', 'Chennai', NULL, '{medicine,healthcare,doctor,work}', 'published', now()),
('work', 'Quality Assurance Executive', 'qa-dr-reddys', 'Ensure pharmaceutical products meet regulatory standards.', 'QA role at Dr. Reddy''s.', 'Dr. Reddy''s Laboratories', 'IN', 'Hyderabad', NULL, '{pharma,quality,healthcare,work}', 'published', now()),
('study', 'Master of Public Health (MPH)', 'mph-tiss', 'Focus on epidemiology, health policy, and community medicine.', 'Public health degree.', 'Tata Institute of Social Sciences (TISS)', 'IN', 'Mumbai', 'MPH', '{public health,healthcare,pg}', 'published', now()),
('work', 'Healthcare Consultant', 'consultant-practo', 'Optimize clinic operations and integrate digital health records.', 'Consulting in digital health.', 'Practo', 'IN', 'Bangalore', NULL, '{healthtech,consulting,work}', 'published', now()),

-- ENERGY / OIL & GAS / RENEWABLES
('work', 'Graduate Engineer Trainee (Petroleum)', 'get-ongc', 'Core engineering role in upstream oil exploration.', 'Engineering role at ONGC.', 'ONGC', 'IN', 'Dehradun', NULL, '{oil,gas,energy,engineering,work}', 'published', now()),
('work', 'Solar Project Engineer', 'solar-engineer-adani', 'Design and execute utility-scale solar power plants.', 'Renewable energy role.', 'Adani Green Energy', 'IN', 'Ahmedabad', NULL, '{renewables,solar,energy,work}', 'published', now()),
('work', 'Chemical Engineer', 'chem-eng-reliance', 'Process engineering for petrochemical refineries.', 'Engineering at Reliance.', 'Reliance Industries Limited', 'IN', 'Jamnagar', NULL, '{chemical,oil,manufacturing,work}', 'published', now()),
('study', 'M.Tech in Renewable Energy', 'mtech-renewable-iit-roorkee', 'Advanced study of solar, wind, and bioenergy systems.', 'PG degree in renewables.', 'IIT Roorkee', 'IN', 'Roorkee', 'M.Tech Renewable Energy', '{engineering,renewables,pg}', 'published', now()),

-- FMCG / RETAIL
('work', 'Area Sales Manager', 'asm-hul', 'Manage distribution networks and drive FMCG sales in a territory.', 'Sales role at HUL.', 'Hindustan Unilever Limited (HUL)', 'IN', 'Mumbai', NULL, '{fmcg,sales,management,work}', 'published', now()),
('work', 'Brand Manager', 'brand-manager-itc', 'Develop brand strategies and marketing campaigns for consumer goods.', 'Marketing role at ITC.', 'ITC Limited', 'IN', 'Kolkata', NULL, '{fmcg,marketing,brand,work}', 'published', now()),
('work', 'Retail Operations Executive', 'retail-ops-reliance', 'Oversee store operations, inventory, and customer experience.', 'Retail operations role.', 'Reliance Retail', 'IN', 'Mumbai', NULL, '{retail,operations,work}', 'published', now()),
('study', 'MBA in Marketing', 'mba-marketing-spjimr', 'Specialization in consumer behavior, digital marketing, and sales.', 'Top marketing MBA.', 'SPJIMR', 'IN', 'Mumbai', 'MBA Marketing', '{management,marketing,pg}', 'published', now()),

-- AUTOMOTIVE / EV
('work', 'EV Battery Systems Engineer', 'ev-battery-ather', 'Design and test lithium-ion battery packs for electric scooters.', 'EV engineering role.', 'Ather Energy', 'IN', 'Bangalore', NULL, '{ev,automotive,hardware,work}', 'published', now()),
('work', 'Automotive Designer', 'auto-designer-mahindra', 'Conceptualize exterior and interior designs for new passenger vehicles.', 'Design role at Mahindra.', 'Mahindra & Mahindra', 'IN', 'Chennai', NULL, '{design,automotive,work}', 'published', now()),
('work', 'Supply Chain Analyst', 'sc-analyst-maruti', 'Optimize parts procurement and just-in-time manufacturing logistics.', 'Supply chain role.', 'Maruti Suzuki', 'IN', 'Gurgaon', NULL, '{supply chain,automotive,work}', 'published', now()),
('study', 'M.Tech in Automotive Engineering', 'mtech-auto-vit', 'Focus on vehicle dynamics, IC engines, and hybrid systems.', 'PG auto engineering.', 'VIT Vellore', 'IN', 'Vellore', 'M.Tech Automotive', '{engineering,automotive,pg}', 'published', now()),

-- TELECOM / NETWORKING
('work', 'Network Optimization Engineer', 'network-jio', 'Monitor and improve 5G network performance and coverage.', 'Telecom engineering at Jio.', 'Reliance Jio', 'IN', 'Navi Mumbai', NULL, '{telecom,networking,5g,work}', 'published', now()),
('work', 'Telecom Software Developer', 'telecom-dev-airtel', 'Develop billing and customer relationship management systems.', 'Software role at Airtel.', 'Bharti Airtel', 'IN', 'Gurgaon', NULL, '{telecom,software,work}', 'published', now()),
('study', 'B.Tech in Electronics & Communication', 'btech-ece-nit-surathkal', 'Core electronics, signal processing, and communication systems.', 'ECE degree.', 'NIT Surathkal', 'IN', 'Mangalore', 'B.Tech ECE', '{engineering,ece,ug}', 'published', now()),
('professional', 'Cisco Certified Network Associate (CCNA)', 'ccna-certification', 'Industry-standard certification for network engineers.', 'IT networking certification.', 'Cisco Systems', 'IN', 'Online', NULL, '{networking,it,certification}', 'published', now()),

-- BANKING / INSURANCE / FINANCIAL SERVICES
('work', 'Credit Risk Analyst', 'credit-risk-sbi', 'Assess corporate loan applications and evaluate financial risk models.', 'Risk role at SBI.', 'State Bank of India', 'IN', 'Mumbai', NULL, '{banking,finance,risk,work}', 'published', now()),
('work', 'Actuarial Trainee', 'actuary-lic', 'Calculate insurance premiums, dividends, and reserves using statistics.', 'Insurance analytics role.', 'LIC India', 'IN', 'Mumbai', NULL, '{insurance,actuary,math,work}', 'published', now()),
('work', 'Wealth Relationship Manager', 'wealth-rm-icici', 'Manage high-net-worth client portfolios and investment advisory.', 'Wealth management role.', 'ICICI Bank', 'IN', 'Mumbai', NULL, '{banking,wealth,sales,work}', 'published', now()),
('study', 'Master of Finance (M.Fin)', 'mfin-jbims', 'Advanced quantitative finance and investment banking principles.', 'PG finance degree.', 'Jamnalal Bajaj Institute of Management Studies (JBIMS)', 'IN', 'Mumbai', 'M.Fin', '{finance,banking,pg}', 'published', now()),

-- IT SERVICES / CONSULTING
('work', 'SAP Functional Consultant', 'sap-consultant-tech-mahindra', 'Implement SAP ERP solutions for global enterprise clients.', 'ERP consulting role.', 'Tech Mahindra', 'IN', 'Pune', NULL, '{it,consulting,erp,work}', 'published', now()),
('work', 'Cybersecurity Analyst', 'cybersec-hcl', 'Monitor threats, conduct vulnerability assessments, and secure networks.', 'Security role at HCL.', 'HCLTech', 'IN', 'Noida', NULL, '{it,security,cybersecurity,work}', 'published', now()),
('work', 'Cloud Architect', 'cloud-arch-lrim', 'Design cloud-native architectures on AWS/Azure for digital transformation.', 'Cloud role at LTI Mindtree.', 'LTIMindtree', 'IN', 'Bangalore', NULL, '{it,cloud,architecture,work}', 'published', now()),
('study', 'B.Tech in Information Technology', 'btech-it-anna', 'Focuses on software engineering, databases, and web technologies.', 'IT engineering degree.', 'Anna University', 'IN', 'Chennai', 'B.Tech IT', '{engineering,it,ug}', 'published', now()),

-- LOGISTICS / E-COMMERCE / SUPPLY CHAIN
('work', 'Logistics Operations Lead', 'logistics-delhivery', 'Manage warehouse operations, last-mile delivery, and fleet routing.', 'Logistics role.', 'Delhivery', 'IN', 'Gurgaon', NULL, '{logistics,operations,supply chain,work}', 'published', now()),
('work', 'Category Manager', 'category-amazon-in', 'P&L responsibility for specific product categories on the marketplace.', 'E-commerce management.', 'Amazon India', 'IN', 'Bangalore', NULL, '{ecommerce,management,retail,work}', 'published', now()),
('study', 'MBA in Supply Chain Management', 'mba-scm-nitie', 'Specialization in procurement, logistics, and operations research.', 'Top SCM program.', 'IIM Mumbai (formerly NITIE)', 'IN', 'Mumbai', 'MBA Supply Chain', '{management,supply chain,pg}', 'published', now()),
('work', 'Inventory Data Analyst', 'inventory-myntra', 'Use data to optimize stock levels and reduce turnaround times.', 'Data role in e-commerce.', 'Myntra', 'IN', 'Bangalore', NULL, '{ecommerce,data,analytics,work}', 'published', now()),

-- EDTECH / EDUCATION
('work', 'Instructional Designer', 'id-upgrad', 'Design curriculum and interactive learning modules for online degrees.', 'EdTech content role.', 'upGrad', 'IN', 'Mumbai', NULL, '{education,edtech,design,work}', 'published', now()),
('work', 'Student Success Manager', 'success-manager-unacademy', 'Guide and mentor students preparing for competitive exams.', 'Student advisory role.', 'Unacademy', 'IN', 'Bangalore', NULL, '{education,edtech,mentorship,work}', 'published', now()),
('study', 'M.Ed (Master of Education)', 'med-cie-delhi', 'Advanced pedagogy, educational psychology, and curriculum design.', 'PG education degree.', 'Central Institute of Education', 'IN', 'New Delhi', 'M.Ed', '{education,teaching,pg}', 'published', now()),

-- GAMING / ANIMATION / ENTERTAINMENT
('work', 'Game Developer (Unity)', 'game-dev-nazara', 'Develop core gameplay mechanics for mobile multiplayer games.', 'Gaming software role.', 'Nazara Technologies', 'IN', 'Mumbai', NULL, '{gaming,software,unity,work}', 'published', now()),
('work', 'VFX Artist', 'vfx-artist-redchillies', 'Create visual effects for feature films and commercials.', 'VFX role in entertainment.', 'Red Chillies VFX', 'IN', 'Mumbai', NULL, '{entertainment,vfx,creative,work}', 'published', now()),
('study', 'B.Sc in Animation and Multimedia', 'bsc-animation-manipal', '3D modeling, rigging, animation, and post-production techniques.', 'Animation degree.', 'Manipal Academy of Higher Education', 'IN', 'Manipal', 'B.Sc Animation', '{animation,creative,design,ug}', 'published', now()),
('work', 'Content Strategist', 'content-hotstar', 'Plan and acquire regional content for OTT streaming.', 'Media strategy role.', 'Disney+ Hotstar', 'IN', 'Mumbai', NULL, '{entertainment,media,strategy,work}', 'published', now())

ON CONFLICT (slug) DO NOTHING;
