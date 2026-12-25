-- ================================================================
-- Enalisis — Seed Data
-- ================================================================

-- ── site_settings (TDD §10) ──────────────────────────────────
INSERT OR IGNORE INTO site_settings (key, value) VALUES
  ('company_name',      'EnaLisis'),
  ('company_tagline',   'Software Solutions and Cybersecurity Operations'),
  ('company_email',     'enalisisteam@gmail.com'),
  ('company_phone',     '+91-8960900633'),
  ('company_address',   'Goa Garden, 1848, Shiv Kripa Enclave, Uttar Pradesh, India'),
  ('linkedin_url',      'https://linkedin.com/company/enalisis'),
  ('twitter_url',       ''),
  ('github_url',        ''),
  ('hero_home_headline','Defend. Develop. Deliver.'),
  ('hero_home_sub',     'Enterprise-grade software solutions and cybersecurity operations built for the complexity of modern digital infrastructure.'),
  ('footer_text',       'Enterprise cybersecurity operations and software solutions. Protecting what matters, building what is next.');

-- ── hero_images ───────────────────────────────────────────────
INSERT OR IGNORE INTO hero_images (page, image_url, alt_text) VALUES
  ('home',       'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1400&q=85', 'Cybersecurity operations center'),
  ('services',   'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1400&q=85', 'Security research laboratory'),
  ('products',   'https://images.unsplash.com/photo-1551808525-51a94da548ce?w=1400&q=85', 'Enterprise software platform'),
  ('newsletter', 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1400&q=85', 'Security intelligence briefing'),
  ('careers',    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1400&q=85', 'Team collaboration'),
  ('portal',     'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1400&q=85',  'Employee portal');

-- ── services ─────────────────────────────────────────────────
INSERT OR IGNORE INTO services (slug, title, subtitle, description, image_url, features, stats, sort_order) VALUES
('cybersecurity-operations','Cybersecurity Operations','24/7 SOC Monitoring and Threat Response',
 'Our Security Operations Center delivers around-the-clock monitoring, detection, and response across your entire digital estate. Staffed by certified Tier 1–3 analysts supported by AI-assisted triage, we handle everything from alert management to full incident response and forensic investigation.',
 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80',
 '["24/7 Tier 1–3 analyst coverage","AI-assisted alert triage and correlation","SIEM, SOAR, and threat intelligence integration","Incident response and digital forensics","Threat hunting and adversary emulation","Post-incident reporting and remediation guidance"]',
 '[{"label":"Mean Time to Detect","value":"3 min"},{"label":"Mean Time to Respond","value":"12 min"},{"label":"Events Analyzed Daily","value":"500M+"},{"label":"Certification","value":"ISO 27001"}]',1),

('software-development','Software Development','Secure, Scalable Custom Engineering',
 'End-to-end custom software development for enterprises that cannot afford to compromise on security. From microservices architecture to full-stack web and mobile applications, our engineers build with security baked in at every layer.',
 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&q=80',
 '["Full-stack web and mobile development","Microservices and API-first architecture","Agile delivery with two-week sprint cycles","Security code review at every pull request","Performance engineering and load testing","Cloud-native deployment on AWS, Azure, or GCP"]',
 '[{"label":"Avg Delivery Cycle","value":"2 weeks"},{"label":"Code Coverage","value":"> 90%"},{"label":"Languages","value":"12+"},{"label":"Projects Delivered","value":"300+"}]',2),

('penetration-testing','Penetration Testing','Find Vulnerabilities Before Attackers Do',
 'Our OSCP, CREST, and CEH certified testers conduct thorough assessments using the same tools as real adversaries. Every engagement includes a detailed findings report with CVSS scores, proof-of-concept evidence, and prioritised remediation guidance.',
 'https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=800&q=80',
 '["Network and infrastructure penetration testing","Web application and API security assessments","Mobile application testing (iOS and Android)","Red team and adversarial simulation exercises","Social engineering and phishing assessments","CVSS-scored report with remediation steps"]',
 '[{"label":"Certified Testers","value":"OSCP/CREST"},{"label":"Avg Findings","value":"23"},{"label":"Turnaround","value":"10 days"},{"label":"Retest Included","value":"Yes"}]',3),

('cloud-security','Cloud Security','Posture Management Across AWS, Azure, and GCP',
 'Cloud misconfigurations are the leading cause of enterprise data breaches. Our cloud security practice covers architecture review, continuous posture management, workload protection, and identity governance across all major cloud platforms.',
 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80',
 '["Cloud Security Posture Management (CSPM)","Cloud Workload Protection Platform (CWPP)","Cloud Infrastructure Entitlement Management (CIEM)","Secure landing zone design","Container and Kubernetes security hardening","Infrastructure-as-Code security scanning"]',
 '[{"label":"Cloud Platforms","value":"AWS/Azure/GCP"},{"label":"Avg Misconfigs Found","value":"41"},{"label":"Remediation SLA","value":"48 hrs"},{"label":"Frameworks","value":"CIS, NIST, CSA"}]',4),

('compliance-grc','Compliance and GRC','From Gap Analysis to Certification',
 'Our GRC team has guided over 80 organisations through ISO 27001, SOC 2 Type II, GDPR, HIPAA, DORA, and NIS2 programmes — from initial gap assessment through ongoing audit support and continuous evidence collection.',
 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=800&q=80',
 '["ISO 27001 gap analysis and implementation","SOC 2 Type I and II readiness","GDPR, HIPAA, and DORA advisory","Policy and procedure development","Continuous compliance monitoring","Third-party vendor risk management"]',
 '[{"label":"Frameworks","value":"ISO/SOC 2/GDPR/HIPAA/DORA/NIS2"},{"label":"Clients Certified","value":"80+"},{"label":"Avg to ISO 27001","value":"6 months"},{"label":"Audit Support","value":"Ongoing"}]',5),

('devsecops','DevSecOps','Security as Code Across Your Pipeline',
 'We embed security controls directly into your CI/CD pipeline so every commit, build, and deployment is automatically scanned, validated, and gated against your security policy.',
 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=800&q=80',
 '["Static Application Security Testing (SAST)","Dynamic Application Security Testing (DAST)","Software Composition Analysis (SCA)","Container image scanning and runtime protection","Secrets detection in pipelines","Policy-as-code with Open Policy Agent"]',
 '[{"label":"Integrations","value":"GitHub/GitLab/Jenkins/Azure DevOps"},{"label":"Vuln Reduction","value":"74%"},{"label":"Pipeline Detection","value":"< 60 sec"},{"label":"False Positive Rate","value":"< 3%"}]',6);

-- ── products ─────────────────────────────────────────────────
INSERT OR IGNORE INTO products (slug, name, tagline, badge, description, image_url, header_color, features, cta_label, sort_order) VALUES
('enaguard-xdr','EnaGuard XDR','Extended Detection and Response Platform','Enterprise',
 'EnaGuard XDR is our flagship security operations platform, unifying endpoint, network, cloud, and identity telemetry into a single detection and response engine. Powered by a machine learning threat model trained on five years of client incident data.',
 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80','#111827',
 '["Real-time threat correlation across endpoints, network, and cloud","AI-powered anomaly detection with sub-second alert generation","Automated SOAR playbooks for 120+ common attack patterns","Unified dashboard with full MITRE ATT&CK mapping","Integrates with 200+ security tools via open API","Scalable to 500,000 events per second","On-premises, cloud, or hybrid deployment"]',
 'Request Demo',1),

('lisisvault','LisisVault','Privileged Access Management','SaaS',
 'LisisVault gives enterprises complete control over privileged access to their most sensitive systems. Combining just-in-time provisioning, session recording, and automated credential rotation, LisisVault eliminates the standing privileges that attackers exploit in 80% of enterprise breaches.',
 'https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=800&q=80','#003f7c',
 '["Zero-trust privileged session management with live monitoring","Just-in-time access provisioning with automatic expiry","Automated credential rotation on a configurable schedule","Full session recording with searchable audit transcript","Compliance-ready reports for SOC 2, ISO 27001, PCI DSS","MFA enforcement including hardware key and biometric","SAML 2.0 and SCIM provisioning for enterprise SSO"]',
 'Start Free Trial',2),

('enaflow-sdk','EnaFlow SDK','Security-First API Framework','Open Source',
 'EnaFlow SDK is a battle-tested security middleware library for Node.js, Python, and Go. Drop it into any API to gain input validation, injection prevention, rate limiting, bot detection, and OAuth 2.0 — with a single import.',
 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=800&q=80','#1a1a2e',
 '["Drop-in middleware for Node.js, Python, and Go","Automated input validation and injection prevention","Rate limiting, bot detection, and DDoS mitigation","Built-in OAuth 2.0 and OpenID Connect","OWASP Top 10 protection with zero-configuration defaults","200,000+ monthly downloads on npm","Apache 2.0 licensed with commercial support available"]',
 'View on GitHub',3);

-- ── newsletters ───────────────────────────────────────────────
INSERT OR IGNORE INTO newsletters (issue_number, title, excerpt, content, tag, image_url, published_at) VALUES
(47,'The Rise of AI-Powered Spear Phishing','How large language models are enabling hyper-targeted phishing at unprecedented scale and the countermeasures security teams are deploying.','<p>Large language models have fundamentally changed the economics of spear phishing. Where a targeted attack once required hours of manual research, adversaries can now generate personalised lure emails in seconds at industrial scale...</p>','Threat Intelligence','https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80','2025-06-03'),
(46,'Zero Trust in Manufacturing OT Environments','Practical Zero Trust frameworks for industrial control systems and SCADA networks.','<p>Operational technology environments present unique challenges for Zero Trust adoption. Legacy PLCs, air-gap assumptions, and availability-first priorities make direct translation of IT Zero Trust models impractical...</p>','Architecture','https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=600&q=80','2025-05-27'),
(45,'DORA Compliance: What Financial Firms Must Know','A practical readiness checklist for financial institutions under DORA scope.','<p>The Digital Operational Resilience Act entered full enforcement on 17 January 2025. Financial entities now face mandatory ICT risk management frameworks, incident reporting obligations, and digital operational resilience testing requirements...</p>','Compliance','https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80','2025-05-20'),
(44,'Kubernetes Security Hardening in 2025','The top 10 Kubernetes misconfigurations seen in client environments.','<p>Container orchestration attack surfaces have expanded considerably. Our penetration testing team has catalogued the most frequent misconfigurations across 40+ Kubernetes engagements in 2024 and early 2025...</p>','Cloud','https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&q=80','2025-05-13'),
(43,'Ransomware Negotiation: A Legal Perspective','What happens after the ransom note lands — a legal and operational guide.','<p>Despite best-in-class preventive controls, ransomware incidents still occur. When they do, organisations face a compressed decision window with significant legal, financial, and reputational stakes...</p>','Incident Response','https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80','2025-05-06'),
(42,'Supply Chain Security: Lessons from 2024','Software supply chain attacks increased 340% last year — patterns and tooling that helped.','<p>The SolarWinds and XZ Utils incidents marked a turning point in how the industry thinks about software supply chain risk. In 2024, attack volume grew 340% year-over-year with adversaries targeting CI/CD pipelines, package registries, and open-source maintainers...</p>','Supply Chain','https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&q=80','2025-04-29'),
(41,'Identity is the New Perimeter','IAM has become the most attacked surface in the enterprise — a deep dive.','<p>Traditional network perimeters have dissolved under the weight of SaaS proliferation, remote work, and multi-cloud adoption. Identity and Access Management is now the primary control surface adversaries target...</p>','Identity','https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=600&q=80','2025-04-22'),
(40,'LLMs in Security Tooling: Hype vs Reality','We tested seven AI-native security tools — here is what actually worked.','<p>Every security vendor now claims AI at the core of their product. We ran structured evaluations of seven AI-native security tools across three use cases: alert triage, static code analysis, and threat hunting...</p>','AI and Security','https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=600&q=80','2025-04-15'),
(39,'Preparing for NIS2 Directive Enforcement','Mandatory measures for essential and important entities under NIS2.','<p>NIS2 expanded the scope of EU cybersecurity obligations dramatically. Where NIS1 covered approximately 700 entities, NIS2 applies to an estimated 160,000 organisations across 18 critical sectors...</p>','Compliance','https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80','2025-04-08');

-- ── jobs ─────────────────────────────────────────────────────
INSERT OR IGNORE INTO jobs (title, department, type, location, experience, description, requirements, nice_to_have, image_url) VALUES
('Senior Security Engineer','security','full','Prayagraj / Remote','5+ years','Lead security engineering initiatives across client environments and internal infrastructure.',
 '["CISSP or equivalent certification","5+ years in enterprise security","Strong knowledge of SIEM platforms","Scripting proficiency in Python or Go"]',
 '["Cloud-native security experience","Threat intelligence platform experience"]',
 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80'),

('Frontend Engineer','engineering','full','Prayagraj','3+ years','Build and maintain Enalisis client-facing products and internal tooling using modern frontend stacks.',
 '["3+ years React or Vue experience","TypeScript proficiency","Performance optimisation experience","Accessibility standards knowledge"]',
 '["Security product UI experience","Design system experience"]',
 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&q=80'),

('Penetration Tester','security','full','Remote','4+ years','Conduct network, web application, and red team engagements for enterprise clients.',
 '["OSCP or CREST certification","4+ years offensive security experience","Proficiency with Burp Suite and Metasploit","Strong technical report writing"]',
 '["Published CVEs","Bug bounty track record","Red team exercise experience"]',
 'https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80'),

('Cloud Security Architect','security','full','Hybrid','7+ years','Design and implement cloud security architectures for large enterprise clients.',
 '["AWS or Azure security specialty certification","7+ years cloud experience","CSPM and CWPP platform expertise","IaC security scanning experience"]',
 '["Multi-cloud architecture experience","FinTech or healthcare background"]',
 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&q=80'),

('SOC Analyst L2','security','contract','Prayagraj','2+ years','Investigate and respond to alerts escalated from Tier 1 analysts in our 24/7 SOC.',
 '["2+ years SOC experience","Familiarity with SIEM platforms (Splunk, Sentinel)","Incident handling and triage experience","CompTIA Security+ or equivalent"]',
 '["Threat hunting experience","Malware analysis fundamentals"]',
 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80'),

('DevSecOps Engineer','engineering','full','Remote','4+ years','Integrate security tooling into CI/CD pipelines across internal and client engineering teams.',
 '["4+ years DevOps or platform engineering","SAST/DAST tool integration experience","Kubernetes and container security","GitHub Actions or GitLab CI expertise"]',
 '["OPA and policy-as-code experience","Open source contributions"]',
 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=600&q=80'),

('Backend Engineer','engineering','full','Prayagraj','3+ years','Design and build secure backend services powering Enalisis products and client integrations.',
 '["Go or Python proficiency","REST and GraphQL API design","PostgreSQL or equivalent","Microservices architecture experience"]',
 '["Cloudflare Workers or edge computing experience","Security product background"]',
 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&q=80'),

('Cybersecurity Intern','security','intern','Prayagraj','Student','A hands-on three-month paid internship working alongside senior SOC analysts and penetration testers on real client engagements.',
 '["Pursuing degree in Computer Science, IT, or Cybersecurity","Basic networking knowledge (TCP/IP, DNS, HTTP)","Curiosity-driven and self-motivated"]',
 '["CTF participation","Home lab or personal projects","Any security certification in progress"]',
 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&q=80'),

('Software Engineering Intern','engineering','intern','Prayagraj','Student','Work on real features in Enalisis products. Interns own a component end-to-end from design to production deployment.',
 '["Pursuing degree in Computer Science or related field","Proficiency in one programming language","Basic understanding of web technologies"]',
 '["Open source contributions","Personal projects on GitHub","Exposure to security concepts"]',
 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&q=80'),

('Threat Intelligence Analyst Intern','security','intern','Remote','Student','Research emerging threats, analyse adversary TTPs, and contribute to Enalisis weekly intelligence briefings.',
 '["Strong research and analytical writing skills","Interest in cybersecurity and geopolitics","Ability to synthesise technical and non-technical sources"]',
 '["OSINT tool experience","Blog or published research","MITRE ATT&CK familiarity"]',
 'https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80'),

('GRC Compliance Consultant','operations','contract','Remote','3+ years','Advise clients on ISO 27001, SOC 2, GDPR, and DORA compliance. Lead gap assessments, policy development, and audit preparation.',
 '["3+ years GRC or compliance consulting","ISO 27001 Lead Auditor or Lead Implementer","Strong client-facing communication","Policy and procedure writing expertise"]',
 '["DORA or NIS2 experience","FinTech or healthcare background","GRC platform experience"]',
 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&q=80'),

('HR Business Partner','hr','full','Prayagraj','3+ years','Own the full employee lifecycle for Enalisis engineering and security teams. Partner with leadership on talent strategy.',
 '["3+ years HRBP or HR generalist experience","Experience in tech or cybersecurity hiring","Strong interpersonal and coaching skills"]',
 '["Startup or scale-up environment experience","HR platform administration"]',
 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&q=80');

-- ── apps (Android App Store) ───────────────────────────────────
INSERT OR IGNORE INTO apps (slug, name, icon_url, description, screenshots, version, file_size, release_date, compatibility, download_url, install_guidance, is_published) VALUES
('enaguard-mobile','EnaGuard Mobile','https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=200&q=80',
 'EnaGuard Mobile brings enterprise-grade threat detection and response to your Android device. Monitor security alerts, view incident timelines, and approve SOAR playbook actions on the go.',
 '["https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80","https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80"]',
 '2.4.1','42 MB','2025-01-15','Android 10+',
 'https://enalisis.com/downloads/enaguard-mobile-2.4.1.apk',
 'Download the APK only from a source you trust. On Android, open the downloaded file and follow the on-screen prompts. If Android asks for permission, allow installation for the browser or file manager you used, then turn that permission off when you are done.',
 1),

('lisisvault-auth','LisisVault Authenticator','https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=200&q=80',
 'LisisVault Authenticator provides secure MFA for privileged access management. Generate TOTP codes, approve just-in-time access requests, and view session recordings from your mobile device.',
 '["https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=600&q=80","https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80"]',
 '1.8.3','28 MB','2025-02-20','Android 9+',
 'https://enalisis.com/downloads/lisisvault-auth-1.8.3.apk',
 'Download the APK only from a source you trust. On Android, open the downloaded file and follow the on-screen prompts. If Android asks for permission, allow installation for the browser or file manager you used, then turn that permission off when you are done.',
 1),

('enaflow-devtools','EnaFlow DevTools','https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=200&q=80',
 'EnaFlow DevTools is a companion app for developers using the EnaFlow SDK. Test API endpoints, validate security middleware configurations, and view real-time threat detection logs.',
 '["https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=600&q=80","https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&q=80"]',
 '3.1.0','35 MB','2025-03-10','Android 11+',
 'https://enalisis.com/downloads/enaflow-devtools-3.1.0.apk',
 'Download the APK only from a source you trust. On Android, open the downloaded file and follow the on-screen prompts. If Android asks for permission, allow installation for the browser or file manager you used, then turn that permission off when you are done.',
 1),

('expert-consult','Expert Consult','https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=200&q=80',
 'Expert Connect - Schedule consultations with Enalisis security experts directly from your mobile device. Book time slots, join video calls, and access engagement reports.',
 '["https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600&q=80","https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&q=80"]',
 '1.0.0','15 MB','2025-04-01','Android 10+',
 'https://enalisis.com/downloads/expert-consult-1.0.0.apk',
 'Download the APK only from a source you trust. On Android, open the downloaded file and follow the on-screen prompts. If Android asks for permission, allow installation for the browser or file manager you used, then turn that permission off when you are done.',
 1);

INSERT OR IGNORE INTO employees (employee_id, password_hash, full_name, initials, department, role_title) VALUES
('ENA-1042','PLACEHOLDER_HASH_REPLACE_VIA_ADMIN_API','Arjun Sharma','AS','Engineering','Senior Engineer'),
('ENA-2031','PLACEHOLDER_HASH_REPLACE_VIA_ADMIN_API','Priya Mehta','PM','Security Ops','SOC Lead'),
('ENA-3009','PLACEHOLDER_HASH_REPLACE_VIA_ADMIN_API','Rahul Verma','RV','DevSecOps','DevSecOps Engineer'),
('ENA-4015','PLACEHOLDER_HASH_REPLACE_VIA_ADMIN_API','Neha Singh','NS','GRC','Compliance Analyst'),
('ENA-5007','PLACEHOLDER_HASH_REPLACE_VIA_ADMIN_API','Vikram Rao','VR','SOC','SOC Analyst L2');

-- ── admin ────────────────────────────────────────────────
INSERT OR IGNORE INTO admins (username, password_hash, full_name, rbac_role) VALUES
('admin','PLACEHOLDER_HASH_REPLACE_VIA_SETUP_SCRIPT','Platform Admin','super_admin');
