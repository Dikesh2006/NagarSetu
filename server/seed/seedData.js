import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Staff from '../models/Staff.js';
import Complaint from '../models/Complaint.js';
import ComplaintActivity from '../models/ComplaintActivity.js';
import Notification from '../models/Notification.js';
import Feedback from '../models/Feedback.js';
import SystemSetting from '../models/SystemSetting.js';
import { env } from '../config/env.js';
import { calculatePriorityScore } from '../services/smartEngine.js';

const daysAgo = (days, hours = 0) =>
  new Date(Date.now() - (days * 24 + hours) * 60 * 60 * 1000);

const seedDatabase = async () => {
  try {
    await connectDB();

    console.log('Clearing existing NagarSetu collections...');
    await Promise.all([
      User.deleteMany({}),
      Department.deleteMany({}),
      Staff.deleteMany({}),
      Complaint.deleteMany({}),
      ComplaintActivity.deleteMany({}),
      Notification.deleteMany({}),
      Feedback.deleteMany({}),
      SystemSetting.deleteMany({}),
    ]);

    // 1. System Settings
    await SystemSetting.create({
      key: 'default',
      autoRoutingEnabled: true,
      duplicateRadiusMeters: 350,
      duplicateWindowDays: 14,
      hotspotRadiusMeters: 900,
      hotspotMinComplaints: 2,
      cityName: 'Bhopal',
      cityCenter: { lat: 23.2599, lng: 77.4126 },
    });

    // 2. Default 6 Departments
    const departments = await Department.insertMany([
      {
        name: 'Public Works Department',
        code: 'PWD',
        description: 'Maintains city roads, resurfacing, potholes, damaged roads, and broken footpaths across Bhopal.',
        categories: ['Roads & Potholes'],
        handledIssues: ['Potholes', 'Damaged Roads', 'Broken Footpaths'],
        coverageAreas: ['ALL'],
        headName: 'Er. Rajesh Tiwari',
        contactEmail: 'pwd.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551001',
        slaHours: 48,
        priorityBoost: 4,
      },
      {
        name: 'Sanitation Department',
        code: 'SAN',
        description: 'Garbage collection, overflowing dustbins, street sweeping, and municipal waste management.',
        categories: ['Garbage & Sanitation'],
        handledIssues: ['Garbage Collection', 'Overflowing Dustbins', 'Waste Management'],
        coverageAreas: ['ALL'],
        headName: 'Dr. Meenakshi Joshi',
        contactEmail: 'sanitation.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551002',
        slaHours: 24,
        priorityBoost: 2,
      },
      {
        name: 'Water Supply Department',
        code: 'WSD',
        description: 'Water leakage repair, broken water pipelines, pressure balancing, and supply reliability.',
        categories: ['Water Leakage'],
        handledIssues: ['Water Leakage', 'Broken Water Pipelines', 'Water Supply Problems'],
        coverageAreas: ['ALL'],
        headName: 'Er. Vikramaditya Saxena',
        contactEmail: 'water.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551003',
        slaHours: 24,
        priorityBoost: 6,
      },
      {
        name: 'Electricity Department',
        code: 'ELC',
        description: 'Broken streetlights, LED fixture replacement, pole repairs, and electricity infrastructure issues.',
        categories: ['Streetlights'],
        handledIssues: ['Broken Streetlights', 'Electricity Infrastructure Issues'],
        coverageAreas: ['ALL'],
        headName: 'Er. Anurag Deshmukh',
        contactEmail: 'electricity.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551004',
        slaHours: 36,
        priorityBoost: 5,
      },
      {
        name: 'Drainage Department',
        code: 'DRN',
        description: 'Blocked drains, sewage problems, manhole covers, and monsoon waterlogging mitigation.',
        categories: ['Drainage'],
        handledIssues: ['Blocked Drains', 'Sewage Problems', 'Waterlogging'],
        coverageAreas: ['ALL'],
        headName: 'Er. Sunita Kulkarni',
        contactEmail: 'drainage.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551005',
        slaHours: 36,
        priorityBoost: 5,
      },
      {
        name: 'Public Infrastructure Department',
        code: 'PID',
        description: 'Damaged public property, broken public facilities, parks, bus shelters, and civic assets.',
        categories: ['Public Infrastructure'],
        handledIssues: ['Damaged Public Property', 'Broken Public Facilities'],
        coverageAreas: ['ALL'],
        headName: 'Er. Harishankar Dubey',
        contactEmail: 'infra.bhopal@nagarsetu.gov.in',
        contactPhone: '+91-755-2551006',
        slaHours: 72,
        priorityBoost: 0,
      },
    ]);

    const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

    // 3. Users (Admin from secure env vars, Staff, Citizens)
    const adminHash = await User.hashPassword(env.admin.password);
    const staffHash = await User.hashPassword('Staff@123');
    const citizenHash = await User.hashPassword('Citizen@123');

    const adminUser = await User.create({
      name: env.admin.name,
      email: env.admin.email,
      passwordHash: adminHash,
      role: 'admin',
      phone: '+91-9826011001',
      address: 'Bhopal Municipal Corporation HQ, Harshvardhan Complex',
      ward: 'Ward 24',
    });

    const staffUsersData = [
      {
        name: 'Rakesh Choudhary',
        email: 'staff.pwd@nagarsetu.gov.in',
        departmentId: deptByCode.PWD._id,
        employeeId: 'BMC-PWD-101',
        designation: 'Junior Engineer (Roads)',
        assignedZones: ['MP Nagar', 'Arera Colony', 'Habibganj', 'TT Nagar'],
      },
      {
        name: 'Kavita Solanki',
        email: 'staff.san@nagarsetu.gov.in',
        departmentId: deptByCode.SAN._id,
        employeeId: 'BMC-SAN-204',
        designation: 'Sanitary Inspector',
        assignedZones: ['New Market', 'Old Bhopal', 'MP Nagar', 'Ashoka Garden'],
      },
      {
        name: 'Manish Rathore',
        email: 'staff.water@nagarsetu.gov.in',
        departmentId: deptByCode.WSD._id,
        employeeId: 'BMC-WSD-309',
        designation: 'Assistant Water Engineer',
        assignedZones: ['Kolar Road', 'Shahpura', 'Arera Colony'],
      },
      {
        name: 'Deepak Mishra',
        email: 'staff.elec@nagarsetu.gov.in',
        departmentId: deptByCode.ELC._id,
        employeeId: 'BMC-ELC-412',
        designation: 'Electrical Supervisor',
        assignedZones: ['ALL'],
      },
      {
        name: 'Neha Chouhan',
        email: 'staff.drn@nagarsetu.gov.in',
        departmentId: deptByCode.DRN._id,
        employeeId: 'BMC-DRN-507',
        designation: 'Drainage Maintenance Officer',
        assignedZones: ['ALL'],
      },
      {
        name: 'Prashant Verma',
        email: 'staff.pid@nagarsetu.gov.in',
        departmentId: deptByCode.PID._id,
        employeeId: 'BMC-PID-603',
        designation: 'Civic Asset Inspector',
        assignedZones: ['ALL'],
      },
    ];

    const staffDocs = [];
    for (const s of staffUsersData) {
      const u = await User.create({
        name: s.name,
        email: s.email,
        passwordHash: staffHash,
        role: 'staff',
        phone: '+91-98260' + Math.floor(10000 + Math.random() * 89999),
        departmentId: s.departmentId,
      });
      const st = await Staff.create({
        userId: u._id,
        departmentId: s.departmentId,
        employeeId: s.employeeId,
        designation: s.designation,
        assignedZones: s.assignedZones,
        maxCapacity: 15,
        isAvailable: true,
      });
      staffDocs.push({ ...st.toObject(), user: u });
    }

    const staffByDept = Object.fromEntries(
      staffDocs.map((s) => [String(s.departmentId), s])
    );

    const citizens = await User.insertMany([
      {
        name: 'Aarav Sharma',
        email: 'aarav.sharma@citizen.in',
        passwordHash: citizenHash,
        role: 'citizen',
        phone: '+91-9893101122',
        address: 'E-4/45 Arera Colony, Bhopal',
        ward: 'Ward 45',
      },
      {
        name: 'Priya Verma',
        email: 'priya.verma@citizen.in',
        passwordHash: citizenHash,
        role: 'citizen',
        phone: '+91-9893203344',
        address: 'Zone 2, MP Nagar, Bhopal',
        ward: 'Ward 43',
      },
      {
        name: 'Rohit Patel',
        email: 'rohit.patel@citizen.in',
        passwordHash: citizenHash,
        role: 'citizen',
        phone: '+91-9893305566',
        address: 'Banjari, Kolar Road, Bhopal',
        ward: 'Ward 80',
      },
      {
        name: 'Ananya Dubey',
        email: 'ananya.dubey@citizen.in',
        passwordHash: citizenHash,
        role: 'citizen',
        phone: '+91-9893407788',
        address: 'TT Nagar, New Market, Bhopal',
        ward: 'Ward 31',
      },
    ]);

    // 4. Sample Bhopal Complaints (Real Bhopal Lat/Lng)
    const sampleComplaints = [
      {
        complaintId: 'NS-2026-0001',
        citizen: citizens[0],
        title: 'Deep crater pothole near MP Nagar Zone 1 Metro Pillar',
        description:
          'A wide and deep pothole has formed near DB City Mall entry lane in MP Nagar Zone 1. Two-wheelers are skidding during evening rush hours.',
        category: 'Roads & Potholes',
        subcategory: 'Potholes',
        urgency: 'critical',
        status: 'in_progress',
        lat: 23.2332,
        lng: 77.4343,
        area: 'MP Nagar',
        ward: 'Ward 43',
        address: 'DB City Mall Main Road, MP Nagar Zone 1, Bhopal',
        deptCode: 'PWD',
        createdDaysAgo: 6,
        acknowledgedDaysAgo: 5,
        inProgressDaysAgo: 3,
        adminRemarks: 'Asphalt patching team dispatched with cold-mix tarmac.',
      },
      {
        complaintId: 'NS-2026-0002',
        citizen: citizens[1],
        title: 'Broken road surface and gravel scatter at MP Nagar Zone 2',
        description:
          'Heavy vehicle movement damaged the intersection near Chetak Bridge approach causing severe traffic bottleneck.',
        category: 'Roads & Potholes',
        subcategory: 'Road Surface',
        urgency: 'high',
        status: 'assigned',
        lat: 23.2358,
        lng: 77.4375,
        area: 'MP Nagar',
        ward: 'Ward 43',
        address: 'Chetak Bridge Approach, MP Nagar Zone 2, Bhopal',
        deptCode: 'PWD',
        createdDaysAgo: 4,
        acknowledgedDaysAgo: 3,
        adminRemarks: 'Survey completed; scheduled for night resurfacing.',
      },
      {
        complaintId: 'NS-2026-0003',
        citizen: citizens[2],
        title: 'Major drinking water pipeline leakage on Kolar Road',
        description:
          'Continuous clean water gushing from an underground main pipe near Banjari Square since morning, flooding the service lane.',
        category: 'Water Leakage',
        subcategory: 'Burst Main',
        urgency: 'critical',
        status: 'in_progress',
        lat: 23.1924,
        lng: 77.4192,
        area: 'Kolar Road',
        ward: 'Ward 80',
        address: 'Near Banjari Square, Kolar Road, Bhopal',
        deptCode: 'WSD',
        createdDaysAgo: 2,
        acknowledgedDaysAgo: 2,
        inProgressDaysAgo: 1,
        adminRemarks: 'Valve isolated and emergency welding crew on site.',
      },
      {
        complaintId: 'NS-2026-0004',
        citizen: citizens[0],
        title: 'Streetlights non-functional along Arera Colony E-4 stretch',
        description:
          'Seven consecutive LED streetlight poles near Bittan Market junction have been completely dark for 4 nights.',
        category: 'Streetlights',
        subcategory: 'Streetlight Outage',
        urgency: 'high',
        status: 'resolved',
        lat: 23.2189,
        lng: 77.4351,
        area: 'Arera Colony',
        ward: 'Ward 45',
        address: 'E-4 Sector Road near Bittan Market, Arera Colony, Bhopal',
        deptCode: 'ELC',
        createdDaysAgo: 12,
        acknowledgedDaysAgo: 11,
        inProgressDaysAgo: 10,
        resolvedDaysAgo: 9,
        resolutionNotes: 'Replaced faulty feeder timer relay and 3 damaged LED drivers.',
        adminRemarks: 'All 7 poles tested and operational.',
      },
      {
        complaintId: 'NS-2026-0005',
        citizen: citizens[3],
        title: 'Overflowing garbage collection bin at New Market Gate 2',
        description:
          'Municipal compactor bin has been overflowing onto the pedestrian walkway causing foul smell and stray cattle hazard.',
        category: 'Garbage & Sanitation',
        subcategory: 'Overflowing Bin',
        urgency: 'high',
        status: 'resolved',
        lat: 23.2367,
        lng: 77.3991,
        area: 'TT Nagar',
        ward: 'Ward 31',
        address: 'Gate No. 2, New Market, TT Nagar, Bhopal',
        deptCode: 'SAN',
        createdDaysAgo: 9,
        acknowledgedDaysAgo: 9,
        inProgressDaysAgo: 8,
        resolvedDaysAgo: 8,
        resolutionNotes: 'Cleared accumulated waste, sanitized area, and added morning shift.',
        adminRemarks: 'Area cleaned and extra bin deployed.',
      },
      {
        complaintId: 'NS-2026-0006',
        citizen: citizens[1],
        title: 'Blocked stormwater drain causing waterlogging near Habibganj',
        description:
          'Plastic waste and silt have choked the roadside drain near Rani Kamalapati station underpass.',
        category: 'Drainage',
        subcategory: 'Blocked Drain',
        urgency: 'high',
        status: 'submitted',
        lat: 23.2295,
        lng: 77.4388,
        area: 'Habibganj',
        ward: 'Ward 44',
        address: 'Rani Kamalapati Underpass East Side, Bhopal',
        deptCode: 'DRN',
        createdDaysAgo: 3,
      },
      {
        complaintId: 'NS-2026-0007',
        citizen: citizens[2],
        title: 'Open manhole cover without warning barrier in Kolar',
        description:
          'A concrete manhole cover cracked and collapsed near Sarvadharam C-Sector market posing severe pedestrian danger.',
        category: 'Drainage',
        subcategory: 'Open Manhole',
        urgency: 'critical',
        status: 'approved',
        lat: 23.1951,
        lng: 77.4224,
        area: 'Kolar Road',
        ward: 'Ward 80',
        address: 'Sarvadharam C-Sector Main Lane, Kolar Road, Bhopal',
        deptCode: 'DRN',
        createdDaysAgo: 1,
        acknowledgedDaysAgo: 1,
        adminRemarks: 'Temporary barricade placed; precast slab ordered.',
      },
      {
        complaintId: 'NS-2026-0008',
        citizen: citizens[3],
        title: 'Damaged bus shelter roof and broken benches at Link Road 1',
        description:
          'Corrugated roof sheet of the municipal bus stop is loose and seating benches are broken.',
        category: 'Public Infrastructure',
        subcategory: 'Bus Shelter',
        urgency: 'medium',
        status: 'under_verification',
        lat: 23.2412,
        lng: 77.4068,
        area: 'TT Nagar',
        ward: 'Ward 31',
        address: 'Link Road No. 1 Bus Stop, Bhopal',
        deptCode: 'PID',
        createdDaysAgo: 5,
      },
      {
        complaintId: 'NS-2026-0009',
        citizen: citizens[0],
        title: 'Irregular waste collection in Shahpura Sector B',
        description:
          'Door-to-door garbage van has skipped Lane 4 for the past three days resulting in waste piles.',
        category: 'Garbage & Sanitation',
        subcategory: 'Waste Accumulation',
        urgency: 'medium',
        status: 'in_progress',
        lat: 23.2044,
        lng: 77.4281,
        area: 'Shahpura',
        ward: 'Ward 48',
        address: 'Sector B, Lane 4, Shahpura, Bhopal',
        deptCode: 'SAN',
        createdDaysAgo: 2,
        acknowledgedDaysAgo: 2,
        inProgressDaysAgo: 1,
        adminRemarks: 'Route supervisor instructed to restore daily 8 AM pickup.',
      },
      {
        complaintId: 'NS-2026-0010',
        citizen: citizens[1],
        title: 'Flickering streetlight pole near Upper Lake VIP Road',
        description:
          'Pole #44 along VIP Road near Raja Bhoj statue is sparking intermittently during wind.',
        category: 'Streetlights',
        subcategory: 'Electrical Hazard',
        urgency: 'high',
        status: 'resolved',
        lat: 23.2554,
        lng: 77.3886,
        area: 'Old Bhopal',
        ward: 'Ward 10',
        address: 'VIP Road near Raja Bhoj Statue, Bhopal',
        deptCode: 'ELC',
        createdDaysAgo: 15,
        acknowledgedDaysAgo: 15,
        inProgressDaysAgo: 14,
        resolvedDaysAgo: 14,
        resolutionNotes: 'Replaced loose junction box wiring and secured earthing.',
        adminRemarks: 'Electrical safety check passed.',
      },
      {
        complaintId: 'NS-2026-0011',
        citizen: citizens[2],
        title: 'Contaminated water supply complaint in Ashoka Garden',
        description:
          'Residents in Block C are receiving turbid water with foul odor for the last 24 hours.',
        category: 'Water Leakage',
        subcategory: 'Water Contamination',
        urgency: 'critical',
        status: 'resolved',
        lat: 23.2618,
        lng: 77.4329,
        area: 'Ashoka Garden',
        ward: 'Ward 68',
        address: 'Block C, Ashoka Garden, Bhopal',
        deptCode: 'WSD',
        createdDaysAgo: 18,
        acknowledgedDaysAgo: 18,
        inProgressDaysAgo: 17,
        resolvedDaysAgo: 16,
        resolutionNotes: 'Detected cross-connection leak at valve chamber; flushed main line and tested chlorine.',
        adminRemarks: 'Water quality sample verified safe.',
      },
      {
        complaintId: 'NS-2026-0012',
        citizen: citizens[3],
        title: 'Potholes and sunken manhole near BHEL Piplani Gate',
        description:
          'Multiple potholes around the bus turn-around near Piplani Gate causing daily congestion.',
        category: 'Roads & Potholes',
        subcategory: 'Road Damage',
        urgency: 'medium',
        status: 'resolved',
        lat: 23.2491,
        lng: 77.4682,
        area: 'BHEL',
        ward: 'Ward 61',
        address: 'Piplani Gate Square, BHEL Township, Bhopal',
        deptCode: 'PWD',
        createdDaysAgo: 22,
        acknowledgedDaysAgo: 21,
        inProgressDaysAgo: 19,
        resolvedDaysAgo: 17,
        resolutionNotes: 'Resurfaced 120 sq.m patch and leveled manhole ring.',
        adminRemarks: 'Work completed and inspected.',
      },
      {
        complaintId: 'NS-2026-0013',
        citizen: citizens[0],
        title: 'Park walking track tiles broken in Ekant Park',
        description:
          'Several interlocking tiles on the eastern jogging loop are uprooted due to tree roots.',
        category: 'Public Infrastructure',
        subcategory: 'Park Maintenance',
        urgency: 'low',
        status: 'under_verification',
        lat: 23.2131,
        lng: 77.4241,
        area: 'Char Imli',
        ward: 'Ward 46',
        address: 'Ekant Park East Loop, Char Imli, Bhopal',
        deptCode: null, // Unassigned queue demo!
        createdDaysAgo: 2,
      },
      {
        complaintId: 'NS-2026-0014',
        citizen: citizens[1],
        title: 'Garbage dumped behind MP Nagar Zone 1 commercial block',
        description:
          'Commercial construction debris and restaurant waste piled behind Plot 18 service alley.',
        category: 'Garbage & Sanitation',
        subcategory: 'Illegal Dumping',
        urgency: 'medium',
        status: 'assigned',
        lat: 23.2325,
        lng: 77.4321,
        area: 'MP Nagar',
        ward: 'Ward 43',
        address: 'Service Lane behind Plot 18, MP Nagar Zone 1, Bhopal',
        deptCode: 'SAN',
        createdDaysAgo: 3,
        acknowledgedDaysAgo: 2,
        adminRemarks: 'Notice issued to adjacent commercial complex; JCB scheduled.',
      },
      {
        complaintId: 'NS-2026-0015',
        citizen: citizens[3],
        title: 'Duplicate test report: streetlight out at Chowk Bazaar',
        description: 'Already repaired pole reported again mistakenly with wrong landmark.',
        category: 'Streetlights',
        subcategory: 'Lamp Pole',
        urgency: 'low',
        status: 'rejected',
        lat: 23.2584,
        lng: 77.4018,
        area: 'Old Bhopal',
        ward: 'Ward 14',
        address: 'Chowk Bazaar Main Road, Old Bhopal',
        deptCode: 'ELC',
        createdDaysAgo: 10,
        rejectedDaysAgo: 9,
        rejectionReason: 'Duplicate report for an already resolved pole in Ward 14.',
        adminRemarks: 'Closed as duplicate of earlier maintenance ticket.',
      },
      {
        complaintId: 'NS-2026-0016',
        citizen: citizens[2],
        title: 'Severe waterlogging near Ayodhya Bypass Nala bridge',
        description:
          'Silted culvert under Ayodhya Bypass is backing up onto the service road.',
        category: 'Drainage',
        subcategory: 'Nala Overflow',
        urgency: 'high',
        status: 'in_progress',
        lat: 23.2741,
        lng: 77.4563,
        area: 'Ayodhya Nagar',
        ward: 'Ward 69',
        address: 'Ayodhya Bypass Culvert, Bhopal',
        deptCode: 'DRN',
        createdDaysAgo: 5,
        acknowledgedDaysAgo: 4,
        inProgressDaysAgo: 2,
        adminRemarks: 'Desilting excavator deployed on upstream channel.',
      },
    ];

    const createdComplaints = [];

    for (const item of sampleComplaints) {
      const dept = item.deptCode ? deptByCode[item.deptCode] : null;
      const staff = dept ? staffByDept[String(dept._id)] : null;
      const createdAt = daysAgo(item.createdDaysAgo);

      const priorityCalc = calculatePriorityScore({
        urgency: item.urgency,
        category: item.category,
        nearbyReportsCount: item.area === 'MP Nagar' || item.area === 'Kolar Road' ? 1 : 0,
        createdAt,
        departmentPriorityBoost: dept?.priorityBoost || 0,
      });

      const aiStatus =
        item.status === 'rejected'
          ? 'rejected'
          : item.complaintId === 'NS-2026-0013' || item.complaintId === 'NS-2026-0008'
          ? 'needs_manual_review'
          : 'ai_verified';

      const aiConfidence =
        aiStatus === 'rejected' ? 28 : aiStatus === 'needs_manual_review' ? 58 : 86;

      const isDupDemo = item.complaintId === 'NS-2026-0014';

      const deptAccepted =
        dept && ['in_progress', 'work_completed', 'resolved'].includes(item.status);
      const acceptanceStatus = !dept
        ? 'pending_acceptance'
        : item.status === 'rejected'
        ? 'returned'
        : deptAccepted
        ? 'accepted'
        : 'pending_acceptance';
      const workStage = !dept
        ? 'not_started'
        : item.status === 'resolved'
        ? 'verified_closed'
        : item.status === 'in_progress'
        ? 'in_progress'
        : item.status === 'rejected'
        ? 'returned'
        : 'not_started';

      const workHistory = [];
      if (deptAccepted) {
        workHistory.push({
          stage: 'accepted',
          note: `${dept.name} accepted field assignment.`,
          updatedBy: staff?.user?._id || adminUser._id,
          updatedByName: staff?.user?.name || dept.headName,
          updatedAt: item.acknowledgedDaysAgo ? daysAgo(item.acknowledgedDaysAgo) : createdAt,
        });
      }
      if (['in_progress', 'resolved'].includes(item.status)) {
        workHistory.push({
          stage: 'in_progress',
          note: item.adminRemarks || 'Field inspection & repair underway.',
          updatedBy: staff?.user?._id || adminUser._id,
          updatedByName: staff?.user?.name || dept.headName,
          updatedAt: item.inProgressDaysAgo ? daysAgo(item.inProgressDaysAgo) : createdAt,
        });
      }
      if (item.status === 'resolved') {
        workHistory.push({
          stage: 'verified_closed',
          note: item.resolutionNotes || 'Completion verified and closed.',
          updatedBy: adminUser._id,
          updatedByName: adminUser.name,
          updatedAt: item.resolvedDaysAgo ? daysAgo(item.resolvedDaysAgo) : createdAt,
        });
      }

      const comp = await Complaint.create({
        complaintId: item.complaintId,
        citizenId: item.citizen._id,
        title: item.title,
        description: item.description,
        category: item.category,
        subcategory: item.subcategory,
        urgency: item.urgency,
        priority: priorityCalc.priority,
        priorityScore: priorityCalc.priorityScore,
        priorityBreakdown: priorityCalc.priorityBreakdown,
        status: item.status,
        location: {
          type: 'Point',
          coordinates: [item.lng, item.lat],
          address: item.address,
          area: item.area,
          ward: item.ward,
          accuracy: 16,
        },
        submittedAt: createdAt,
        departmentId: dept ? dept._id : null,
        assignedDepartmentName: dept ? dept.name : '',
        assignedByAdminId: dept ? adminUser._id : null,
        assignedAt: dept ? new Date(createdAt.getTime() + 60 * 1000) : null,
        assignmentInstructions: dept
          ? `Inspect ${item.area} site and log completion photos before closing.`
          : '',
        departmentAcceptance: {
          status: acceptanceStatus,
          respondedBy: deptAccepted ? staff?.user?._id || adminUser._id : null,
          respondedAt: deptAccepted
            ? item.acknowledgedDaysAgo
              ? daysAgo(item.acknowledgedDaysAgo)
              : createdAt
            : null,
          note: deptAccepted ? 'Accepted by department operations desk.' : '',
        },
        workProgress: {
          stage: workStage,
          completionNotes: item.resolutionNotes || '',
          completedBy: item.status === 'resolved' ? staff?.user?._id || null : null,
          completedAt: item.resolvedDaysAgo ? daysAgo(item.resolvedDaysAgo) : null,
          history: workHistory,
        },
        assignedStaffId: staff ? staff._id : null,
        routingStatus: dept ? 'auto_assigned' : 'unassigned_queue',
        routingNotes: dept
          ? `Auto-routed to ${dept.name} for ${item.area} (${item.category}).`
          : 'Queued in Unassigned Admin Queue for manual department verification.',
        isPotentialDuplicate: isDupDemo,
        potentialDuplicates: isDupDemo
          ? [
              {
                complaintId: 'NS-2026-0001',
                title: 'Deep crater pothole near MP Nagar Zone 1 Metro Pillar',
                category: 'Roads & Potholes',
                distanceMeters: 238,
                textSimilarityPct: 42,
                imageMatch: false,
                matchReason: '238m away • 42% text similarity',
                status: 'in_progress',
              },
            ]
          : [],
        aiVerification: {
          status: aiStatus,
          confidenceScore: aiConfidence,
          reason:
            aiStatus === 'rejected'
              ? 'Demo Mode Simulation: Report flagged as duplicate/irrelevant to active pole records.'
              : aiStatus === 'needs_manual_review'
              ? 'Demo Mode Simulation: Low visual detail or unassigned locality requires human confirmation before dispatch.'
              : `Demo Mode Simulation: Report details and location metadata align with ${item.category}.`,
          detectedCategory: item.category,
          categoryMatch: aiStatus !== 'rejected',
          qualityFlags: aiStatus === 'needs_manual_review' ? ['low_detail'] : [],
          mode: 'demo_mock',
          provider: 'demo-mock-verifier',
          analyzedAt: createdAt,
          adminReview: {
            decision:
              item.status === 'rejected'
                ? 'rejected'
                : aiStatus === 'needs_manual_review'
                ? 'pending'
                : 'approved',
            reviewedBy: aiStatus === 'needs_manual_review' ? null : adminUser._id,
            reviewedAt: aiStatus === 'needs_manual_review' ? null : createdAt,
            note:
              aiStatus === 'needs_manual_review'
                ? ''
                : 'Verified in municipal seed dataset.',
          },
        },
        locationVerification: {
          status: 'consistent',
          accuracyMeters: 16,
          message: `Coordinates (${item.lat}, ${item.lng}) are within Bhopal municipal bounds (±16m accuracy).`,
        },
        adminRemarks: item.adminRemarks || '',
        resolutionNotes: item.resolutionNotes || '',
        rejectionReason: item.rejectionReason || '',
        acknowledgedAt: item.acknowledgedDaysAgo ? daysAgo(item.acknowledgedDaysAgo) : null,
        inProgressAt: item.inProgressDaysAgo ? daysAgo(item.inProgressDaysAgo) : null,
        resolvedAt: item.resolvedDaysAgo ? daysAgo(item.resolvedDaysAgo) : null,
        rejectedAt: item.rejectedDaysAgo ? daysAgo(item.rejectedDaysAgo) : null,
        createdAt,
        updatedAt: createdAt,
      });

      createdComplaints.push({ doc: comp, meta: item, dept, staff });

      // Activity Logs
      await ComplaintActivity.create({
        complaintId: comp._id,
        actorId: item.citizen._id,
        actorName: item.citizen.name,
        actorRole: 'citizen',
        action: 'Complaint Submitted',
        newStatus: 'pending',
        note: `Reported at ${item.address}`,
        createdAt,
      });

      if (dept) {
        await ComplaintActivity.create({
          complaintId: comp._id,
          actorName: 'NagarSetu Routing Engine',
          actorRole: 'system',
          action: 'Auto-Routed to Department',
          note: `Assigned to ${dept.name}${staff ? ` (${staff.user.name})` : ''}.`,
          createdAt: new Date(createdAt.getTime() + 60 * 1000),
        });
      }

      if (item.acknowledgedDaysAgo) {
        await ComplaintActivity.create({
          complaintId: comp._id,
          actorId: adminUser._id,
          actorName: adminUser.name,
          actorRole: 'admin',
          action: 'Complaint Acknowledged',
          previousStatus: 'pending',
          newStatus: 'acknowledged',
          note: 'Verified report and confirmed field schedule.',
          createdAt: daysAgo(item.acknowledgedDaysAgo),
        });
      }

      if (item.inProgressDaysAgo) {
        await ComplaintActivity.create({
          complaintId: comp._id,
          actorId: staff?.user?._id || adminUser._id,
          actorName: staff?.user?.name || adminUser.name,
          actorRole: staff ? 'staff' : 'admin',
          action: 'Work Started',
          previousStatus: 'acknowledged',
          newStatus: 'in_progress',
          note: item.adminRemarks || 'Field crew dispatched to site.',
          createdAt: daysAgo(item.inProgressDaysAgo),
        });
      }

      if (item.resolvedDaysAgo) {
        await ComplaintActivity.create({
          complaintId: comp._id,
          actorId: staff?.user?._id || adminUser._id,
          actorName: staff?.user?.name || adminUser.name,
          actorRole: staff ? 'staff' : 'admin',
          action: 'Complaint Resolved',
          previousStatus: 'in_progress',
          newStatus: 'resolved',
          note: item.resolutionNotes,
          createdAt: daysAgo(item.resolvedDaysAgo),
        });
      }

      if (item.rejectedDaysAgo) {
        await ComplaintActivity.create({
          complaintId: comp._id,
          actorId: adminUser._id,
          actorName: adminUser.name,
          actorRole: 'admin',
          action: 'Complaint Rejected',
          previousStatus: 'pending',
          newStatus: 'rejected',
          note: item.rejectionReason,
          createdAt: daysAgo(item.rejectedDaysAgo),
        });
      }
    }

    // 5. Feedback on resolved issues
    const resolvedSamples = createdComplaints.filter((c) => c.doc.status === 'resolved');
    for (const r of resolvedSamples.slice(0, 3)) {
      await Feedback.create({
        complaintId: r.doc._id,
        citizenId: r.meta.citizen._id,
        rating: 5,
        comment: 'Prompt action by the municipal team. Issue completely resolved.',
        resolvedSatisfactorily: true,
      });
    }

    // 6. Notifications
    await Notification.insertMany([
      {
        recipientId: citizens[0]._id,
        complaintId: createdComplaints[0].doc._id,
        complaintCode: 'NS-2026-0001',
        type: 'work_started',
        title: 'Work Started on NS-2026-0001',
        message: 'Public Works Department has dispatched a patching crew to MP Nagar Zone 1.',
        isRead: false,
      },
      {
        recipientId: citizens[0]._id,
        complaintId: createdComplaints[3].doc._id,
        complaintCode: 'NS-2026-0004',
        type: 'complaint_resolved',
        title: 'NS-2026-0004 Resolved',
        message: 'Streetlights along Arera Colony E-4 stretch have been restored.',
        isRead: true,
      },
      {
        recipientId: adminUser._id,
        complaintId: createdComplaints[12].doc._id,
        complaintCode: 'NS-2026-0013',
        type: 'complaint_submitted',
        title: 'Unassigned Queue Item: NS-2026-0013',
        message: 'Ekant Park jogging track report requires manual department review.',
        isRead: false,
      },
    ]);

    console.log('Seed completed successfully!');
    console.log(`Departments: ${departments.length}, Staff: ${staffDocs.length}, Citizens: ${citizens.length}, Complaints: ${createdComplaints.length}`);
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedDatabase();
