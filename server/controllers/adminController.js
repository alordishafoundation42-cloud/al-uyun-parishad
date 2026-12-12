const Registration = require('../models/Registration');
const QuizQuestion = require('../models/QuizQuestion');
const QuizAttempt = require('../models/QuizAttempt');
const WebsiteSettings = require('../models/WebsiteSettings');
const { getDBStatus } = require('../config/db');
const store = require('../utils/store');
const { DEFAULT_QUIZ_QUESTIONS } = require('../utils/defaultQuizQuestions');
const { sendPaymentConfirmationEmail, sendQuizResultEmail } = require('../utils/emailService');

// 1. Dashboard Overview Stats
exports.getDashboardStats = async (req, res) => {
  try {
    let list = store.registrations;
    if (getDBStatus()) {
      try {
        list = await Registration.find();
      } catch {}
    }

    let totalParticipants = 0;
    let totalExpectedFee = 0;
    let totalVerifiedPayments = 0;
    let pendingCount = 0;

    list.forEach(r => {
      totalParticipants += (r.participantCount || 1);
      totalExpectedFee += (r.totalFee || 1000);
      if (r.paymentStatus === 'Verified') {
        totalVerifiedPayments += (r.totalFee || 1000);
      } else if (r.paymentStatus === 'Pending') {
        pendingCount += 1;
      }
    });

    let totalQuizParticipants = store.attempts.length;
    let completedQuizCount = store.attempts.filter(a => a.attemptStatus === 'Completed').length;
    if (getDBStatus()) {
      try {
        totalQuizParticipants = await QuizAttempt.countDocuments();
        completedQuizCount = await QuizAttempt.countDocuments({ attemptStatus: 'Completed' });
      } catch (err) {}
    }

    return res.status(200).json({
      success: true,
      data: {
        totalRegistrations: list.length,
        totalParticipants,
        totalExpectedFee,
        totalVerifiedPayments,
        pendingPaymentsCount: pendingCount,
        totalQuizParticipants,
        completedQuizCount
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Get Registrations with Search & Filter
exports.getRegistrations = async (req, res) => {
  try {
    const { search, paymentStatus, page = 1, limit = 20 } = req.query;

    let list = [...store.registrations];
    if (getDBStatus()) {
      try {
        list = await Registration.find().sort({ createdAt: -1 });
      } catch {}
    }

    if (paymentStatus && paymentStatus !== 'All') {
      list = list.filter(r => r.paymentStatus === paymentStatus);
    }

    if (search) {
      const s = search.trim().toLowerCase();
      list = list.filter(r => 
        r.friendName.toLowerCase().includes(s) || 
        r.mobile.includes(s) || 
        r.registrationNumber.toLowerCase().includes(s)
      );
    }

    const total = list.length;
    const skip = (Number(page) - 1) * Number(limit);
    const paginated = list.slice(skip, skip + Number(limit));

    return res.status(200).json({
      success: true,
      data: {
        registrations: paginated,
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Get Single Registration
exports.getRegistrationById = async (req, res) => {
  try {
    let reg = store.registrations.find(r => String(r._id) === String(req.params.id));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(req.params.id);
      } catch {}
    }
    if (!reg) {
      return res.status(404).json({ success: false, message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' });
    }
    return res.status(200).json({ success: true, data: reg });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 4. Update Registration
exports.updateRegistration = async (req, res) => {
  try {
    const { participatingChildName, ...updateFields } = req.body;
    let reg = store.registrations.find(r => String(r._id) === String(req.params.id));
    if (reg) {
      Object.assign(reg, updateFields);
    }
    if (getDBStatus()) {
      try {
        const updateQuery = { $set: updateFields };
        const childTrim = String(participatingChildName || '').trim();
        if (childTrim) {
          const existingDoc = await Registration.findById(req.params.id).lean();
          const exists = existingDoc && (existingDoc.familyMembers || []).some(m =>
            m.name.toLowerCase() === childTrim.toLowerCase() &&
            ['ছেলে', 'মেয়ে', 'সন্তান'].includes(m.relationship)
          );
          if (!exists) {
            updateQuery.$push = {
              familyMembers: { name: childTrim, age: 10, gender: 'পুরুষ', relationship: 'ছেলে' }
            };
          }
        }
        reg = await Registration.findByIdAndUpdate(req.params.id, updateQuery, { new: true });
      } catch (err) {
        console.error('updateRegistration DB error:', err.message);
      }
    }
    return res.status(200).json({
      success: true,
      message: 'রেজিস্ট্রেশন তথ্য সফলভাবে সংশোধন করা হয়েছে।',
      data: reg
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 5. Delete Registration
exports.deleteRegistration = async (req, res) => {
  try {
    const idx = store.registrations.findIndex(r => String(r._id) === String(req.params.id));
    if (idx !== -1) {
      store.registrations.splice(idx, 1);
    }
    if (getDBStatus()) {
      try {
        await Registration.findByIdAndDelete(req.params.id);
      } catch {}
    }
    return res.status(200).json({
      success: true,
      message: 'রেজিস্ট্রেশন সফলভাবে মুছে ফেলা হয়েছে।'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 6. Verify Payment & Send Email
exports.verifyPayment = async (req, res) => {
  try {
    let reg = store.registrations.find(r => String(r._id) === String(req.params.id));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(req.params.id);
      } catch {}
    }

    if (!reg) {
      return res.status(404).json({ success: false, message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' });
    }

    reg.paymentStatus = 'Verified';
    reg.registrationStatus = 'নিশ্চিত';
    reg.paymentVerifiedAt = new Date();
    if (req.body.adminNote) {
      reg.adminNote = req.body.adminNote;
    }

    let emailSuccess = false;
    try {
      await sendPaymentConfirmationEmail({
        toEmail: reg.email,
        friendName: reg.friendName,
        registrationNumber: reg.registrationNumber,
        participantCount: reg.participantCount,
        totalFee: reg.totalFee
      });
      emailSuccess = true;
      reg.confirmationEmailStatus = 'Sent';
      reg.emailDeliveryLog = reg.emailDeliveryLog || [];
      reg.emailDeliveryLog.push({ sentAt: new Date(), status: 'Success' });
    } catch (mailErr) {
      reg.confirmationEmailStatus = 'Failed';
      reg.emailDeliveryLog = reg.emailDeliveryLog || [];
      reg.emailDeliveryLog.push({ sentAt: new Date(), status: 'Failed', error: mailErr.message });
    }

    if (getDBStatus()) {
      try {
        if (reg.save) {
          await reg.save();
        } else {
          await Registration.findByIdAndUpdate(req.params.id, {
            paymentStatus: reg.paymentStatus,
            registrationStatus: reg.registrationStatus,
            paymentVerifiedAt: reg.paymentVerifiedAt,
            adminNote: reg.adminNote,
            confirmationEmailStatus: reg.confirmationEmailStatus,
            emailDeliveryLog: reg.emailDeliveryLog
          });
        }
      } catch (err) {
        console.error('Payment verify DB update error:', err.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: `পেমেন্ট সফলভাবে যাচাইকৃত হয়েছে। ${emailSuccess ? 'ইমেইল নিশ্চিতকরণ পাঠানো হয়েছে।' : 'ইমেইল সিমুলেশন সম্পন্ন।'}`,
      data: reg
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 7. Reject Payment
exports.rejectPayment = async (req, res) => {
  try {
    const { adminNote } = req.body;
    let reg = store.registrations.find(r => String(r._id) === String(req.params.id));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(req.params.id);
      } catch {}
    }

    if (!reg) {
      return res.status(404).json({ success: false, message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' });
    }

    reg.paymentStatus = 'Rejected';
    reg.registrationStatus = 'বাতিল';
    reg.adminNote = adminNote || 'পেমেন্ট তথ্যের অসঙ্গতি';

    if (getDBStatus()) {
      try {
        if (reg.save) {
          await reg.save();
        } else {
          await Registration.findByIdAndUpdate(req.params.id, {
            paymentStatus: reg.paymentStatus,
            registrationStatus: reg.registrationStatus,
            paymentVerifiedAt: reg.paymentVerifiedAt,
            adminNote: reg.adminNote,
            confirmationEmailStatus: reg.confirmationEmailStatus,
            emailDeliveryLog: reg.emailDeliveryLog
          });
        }
      } catch (err) {
        console.error('Payment verify DB update error:', err.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'পেমেন্ট প্রত্যাখ্যান করা হয়েছে।',
      data: reg
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 8. Resend Confirmation Email
exports.resendConfirmationEmail = async (req, res) => {
  try {
    let reg = store.registrations.find(r => String(r._id) === String(req.params.id));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(req.params.id);
      } catch {}
    }

    if (!reg) {
      return res.status(404).json({ success: false, message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' });
    }

    if (reg.paymentStatus !== 'Verified') {
      return res.status(400).json({
        success: false,
        message: 'পেমেন্ট যাচাই না হওয়া পর্যন্ত নিশ্চিতকরণ ইমেইল পাঠানো যাবে না।'
      });
    }

    await sendPaymentConfirmationEmail({
      toEmail: reg.email,
      friendName: reg.friendName,
      registrationNumber: reg.registrationNumber,
      participantCount: reg.participantCount,
      totalFee: reg.totalFee
    });

    reg.confirmationEmailStatus = 'Sent';
    reg.emailDeliveryLog = reg.emailDeliveryLog || [];
    reg.emailDeliveryLog.push({ sentAt: new Date(), status: 'Success' });

    return res.status(200).json({
      success: true,
      message: 'নিশ্চিতকরণ ইমেইল সফলভাবে পুনরায় পাঠানো হয়েছে।'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 9. Export Registrations as CSV
exports.exportRegistrationsCSV = async (req, res) => {
  try {
    let list = [];
    if (getDBStatus()) {
      try {
        list = await Registration.find().sort({ createdAt: 1 });
      } catch (dbErr) {
        console.error('CSV Export DB query error:', dbErr.message);
      }
    }

    // Fallback to in-memory store if DB is empty or offline and store has records
    if ((!list || list.length === 0) && store.registrations && store.registrations.length > 0) {
      list = store.registrations;
    }

    const header = [
      'রেজিস্ট্রেশন নম্বর',
      'বন্ধুর নাম',
      'মোবাইল নম্বর',
      'ইমেইল',
      'পেশা',
      'সর্বোচ্চ ডিগ্রি',
      'কামিল বিষয়',
      'ডিগ্রির প্রতিষ্ঠান (বাবা)',
      'বাবার বয়স (সনদ অনুযায়ী)',
      'মায়ের নাম',
      'মায়ের মোবাইল',
      'মায়ের পেশা',
      'মায়ের সর্বোচ্চ ডিগ্রি',
      'মায়ের ডিগ্রির প্রতিষ্ঠান',
      'মায়ের বয়স (সনদ অনুযায়ী)',
      'গ্রাম / ওয়ার্ড',
      'পোস্ট অফিস ও কোড',
      'দাদার নাম',
      'দাদির নাম',
      'নানার নাম',
      'নানির নাম',
      'বর্তমান ঠিকানা',
      'স্থায়ী ঠিকানা',
      'মোট অংশগ্রহণকারী (জন)',
      'পারিবারিক সদস্য সংখ্যা',
      'পারিবারিক সদস্যদের বিস্তারিত বিবরণ',
      'মোট শুভেচ্ছা ফি (টাকা)',
      'পেমেন্ট মাধ্যম',
      'ক্যাশ জমার গ্রহীতা (কার কাছে জমা)',
      'ট্রানজেকশন আইডি (TrxID)',
      'টাকা প্রেরক নম্বর',
      'পেমেন্টের তারিখ',
      'পেমেন্ট অবস্থা',
      'রেজিস্ট্রেশন অবস্থা',
      'পেমেন্ট যাচাইয়ের সময়',
      'এডমিন নোট',
      'পেমেন্ট রসিদ / স্লিপ লিংক',
      'রেজিস্ট্রেশনের তারিখ ও সময়'
    ];

    const safeVal = (v) => {
      if (v === undefined || v === null) return '""';
      const str = String(v).replace(/"/g, '""');
      return `"${str}"`;
    };

    const formatDate = (d) => {
      if (!d) return '';
      try {
        const dt = new Date(d);
        if (isNaN(dt.getTime())) return String(d);
        return dt.toISOString().replace('T', ' ').substring(0, 19);
      } catch {
        return String(d);
      }
    };

    const rows = (list || []).map(r => {
      const familyCount = (r.familyMembers && Array.isArray(r.familyMembers)) ? r.familyMembers.length : 0;
      const familyDetails = (familyCount > 0)
        ? r.familyMembers.map(m => `${m.name || 'সদস্য'} (${m.relationship || 'সম্পর্ক অজ্ঞাত'}, ${m.age || 0} বছর, ${m.gender || ''})`).join('; ')
        : 'পারিবারিক সদস্য নেই';

      return [
        safeVal(r.registrationNumber),
        safeVal(r.friendName),
        safeVal(r.mobile),
        safeVal(r.email),
        safeVal(r.profession),
        safeVal(r.highestDegree),
        safeVal(r.kamilSubject || 'প্রযোজ্য নয়'),
        safeVal(r.fatherDegreeInstitution || ''),
        safeVal(r.fatherAge || ''),
        safeVal(r.motherName || ''),
        safeVal(r.motherMobile || ''),
        safeVal(r.motherProfession || ''),
        safeVal(r.motherDegree || ''),
        safeVal(r.motherDegreeInstitution || ''),
        safeVal(r.motherAge || ''),
        safeVal(r.villageOrWard || ''),
        safeVal(r.postOffice || ''),
        safeVal(r.paternalGrandfatherName || ''),
        safeVal(r.paternalGrandmotherName || ''),
        safeVal(r.maternalGrandfatherName || ''),
        safeVal(r.maternalGrandmotherName || ''),
        safeVal(r.presentAddress),
        safeVal(r.permanentAddress),
        safeVal(r.participantCount || (1 + familyCount)),
        safeVal(familyCount),
        safeVal(familyDetails),
        safeVal(r.totalFee || 1000),
        safeVal(r.paymentMethod),
        safeVal(r.cashReceiver || (r.paymentMethod && r.paymentMethod.includes('হাতে') ? 'উল্লেখ নেই' : 'প্রযোজ্য নয়')),
        safeVal(r.transactionId),
        safeVal(r.senderMobile),
        safeVal(formatDate(r.paymentDate)),
        safeVal(r.paymentStatus),
        safeVal(r.registrationStatus),
        safeVal(formatDate(r.paymentVerifiedAt)),
        safeVal(r.adminNote || ''),
        safeVal(r.receiptUrl || ''),
        safeVal(formatDate(r.createdAt))
      ].join(',');
    });

    const csvContent = [header.join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Al_Uyun_Parishad_2026_Registrations.csv"');
    return res.status(200).send('\uFEFF' + csvContent);
  } catch (error) {
    console.error('Export CSV Error:', error);
    return res.status(500).json({ success: false, message: 'CSV ফাইল প্রস্তুত করতে ব্যর্থ হয়েছে: ' + error.message });
  }
};

// Helper: Ensure 20 default questions are seeded in DB
const loadOrSeedQuizQuestions = async () => {
  if (getDBStatus()) {
    try {
      const keyedCount = await QuizQuestion.countDocuments({ questionKey: { $exists: true, $ne: null } });
      if (keyedCount === 0) {
        await QuizQuestion.deleteMany({ questionKey: { $exists: false } });
        await QuizQuestion.insertMany(DEFAULT_QUIZ_QUESTIONS);
      }
      const list = await QuizQuestion.find().sort({ order: 1, createdAt: 1 }).lean();
      if (list.length > 0) return list;
    } catch (err) {
      console.error('loadOrSeedQuizQuestions error:', err.message);
    }
  }
  return DEFAULT_QUIZ_QUESTIONS.map((q, i) => ({ _id: q.questionKey || `q_${i}`, ...q }));
};

// Build expected answers map for a registration
const buildExpectedAnswers = (reg, questionsList) => {
  const expected = {};
  if (reg) {
    expected.reg_father_name = reg.friendName || '';
    expected.reg_mother_name = reg.motherName || '';
    expected.reg_mother_mobile = reg.motherMobile || '';
    expected.reg_father_degree = reg.highestDegree || '';
    expected.reg_father_institution = reg.fatherDegreeInstitution || '';
    expected.reg_mother_degree = reg.motherDegree || '';
    expected.reg_mother_institution = reg.motherDegreeInstitution || '';
    expected.reg_village_ward = reg.villageOrWard || '';
    expected.reg_post_office = reg.postOffice || '';
    expected.reg_paternal_grandfather = reg.paternalGrandfatherName || '';
    expected.reg_paternal_grandmother = reg.paternalGrandmotherName || '';
    expected.reg_maternal_grandmother = reg.maternalGrandmotherName || '';
    expected.reg_maternal_grandfather = reg.maternalGrandfatherName || '';
    expected.reg_father_profession = reg.profession || '';
    expected.reg_mother_profession = reg.motherProfession || '';
    expected.reg_father_age = reg.fatherAge || '';
    expected.reg_mother_age = reg.motherAge || '';
  }
  (questionsList || []).forEach(q => {
    const key = q.questionKey || String(q._id);
    if (!expected[key] && q.correctAnswer) {
      expected[key] = q.correctAnswer;
    }
  });
  return expected;
};

// 10. Quiz Questions Management (DB-backed)
exports.getQuizQuestions = async (req, res) => {
  try {
    const list = await loadOrSeedQuizQuestions();
    return res.status(200).json({ success: true, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'প্রশ্ন লোড করতে সমস্যা: ' + err.message });
  }
};

// 10.1 Quiz Leaderboard & Real-time Attempts for Admin
exports.getQuizLeaderboard = async (req, res) => {
  try {
    let attempts = [];
    if (getDBStatus()) {
      try {
        attempts = await QuizAttempt.find().sort({ score: -1, completionTime: 1 }).lean();
      } catch (err) {
        console.error('QuizAttempt query error:', err.message);
      }
    }

    if ((!attempts || attempts.length === 0) && store.attempts && store.attempts.length > 0) {
      attempts = [...store.attempts].sort((a, b) => (b.score || 0) - (a.score || 0) || (a.completionTime || 0) - (b.completionTime || 0));
    }

    // Load registrations for father mapping & expected answers
    let registrations = [];
    if (getDBStatus()) {
      try {
        registrations = await Registration.find().lean();
      } catch {}
    }
    if ((!registrations || registrations.length === 0) && store.registrations) {
      registrations = store.registrations;
    }

    const regMap = {};
    registrations.forEach(r => {
      regMap[String(r._id)] = r;
      if (r.registrationNumber) regMap[r.registrationNumber] = r;
    });

    const questionsList = await loadOrSeedQuizQuestions();

    const formattedRankings = attempts.map((att, idx) => {
      const minutes = Math.floor((att.completionTime || 0) / 60);
      const seconds = (att.completionTime || 0) % 60;
      const reg = regMap[String(att.registrationId)] || null;

      return {
        rank: idx + 1,
        attemptId: att._id,
        childName: att.childName,
        childIdentifier: att.childIdentifier,
        fatherName: reg?.friendName || 'অজ্ঞাত অভিভাবক',
        fatherMobile: reg?.mobile || 'N/A',
        registrationNumber: reg?.registrationNumber || 'N/A',
        score: att.score || 0,
        totalMarks: att.totalMarks || questionsList.length || 20,
        completionTime: `${minutes} মিনিট ${seconds} সেকেন্ড`,
        completionTimeSeconds: att.completionTime || 0,
        attemptStatus: att.attemptStatus,
        startedAt: att.startedAt,
        submittedAt: att.submittedAt,
        answersCount: Array.isArray(att.answers) ? att.answers.length : 0,
        answers: Array.isArray(att.answers) ? att.answers : [],
        expectedAnswers: buildExpectedAnswers(reg, questionsList),
        isWinner: idx < 3
      };
    });

    // Check publication status from DB
    let isPublished = Boolean(store.settings.isQuizResultsPublished);
    if (getDBStatus()) {
      try {
        const s = await WebsiteSettings.findOne({ key: 'global_settings' }).lean();
        if (s && s.isQuizResultsPublished !== undefined) {
          isPublished = Boolean(s.isQuizResultsPublished);
        }
      } catch {}
    }

    return res.status(200).json({
      success: true,
      data: {
        totalAttempts: attempts.length,
        completedCount: attempts.filter(a => a.attemptStatus === 'Completed').length,
        inProgressCount: attempts.filter(a => a.attemptStatus === 'InProgress').length,
        isPublished,
        questions: questionsList.map(q => ({
          id: q.questionKey || String(q._id),
          question: q.question,
          category: q.category,
          marks: q.marks || 1
        })),
        rankings: formattedRankings
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'মেধা তালিকা লোড করতে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 10.2 Manual Answer Review & Score Override by Admin
exports.reviewQuizAttempt = async (req, res) => {
  try {
    const attemptId = req.params.id;
    const { answers = [] } = req.body;

    let attempt = null;
    if (getDBStatus()) {
      try {
        attempt = await QuizAttempt.findById(attemptId);
      } catch {}
    }
    if (!attempt) {
      attempt = store.attempts.find(a => String(a._id) === String(attemptId));
    }

    if (!attempt) {
      return res.status(404).json({ success: false, message: 'কুইজ উত্তরপত্র পাওয়া যায়নি।' });
    }

    const updatedAnswers = answers.map(a => ({
      questionId: String(a.questionId),
      selectedOption: String(a.selectedOption || ''),
      isCorrect: Boolean(a.isCorrect),
      marksObtained: a.isCorrect ? (Number(a.marksObtained) || 1) : 0
    }));

    const newScore = updatedAnswers.reduce((sum, a) => sum + (a.isCorrect ? (a.marksObtained || 1) : 0), 0);

    attempt.answers = updatedAnswers;
    attempt.score = newScore;

    if (getDBStatus() && typeof attempt.save === 'function') {
      await attempt.save();
    }

    // Sync store if present
    const storeIdx = store.attempts.findIndex(a => String(a._id) === String(attemptId));
    if (storeIdx !== -1) {
      store.attempts[storeIdx].answers = updatedAnswers;
      store.attempts[storeIdx].score = newScore;
    }

    return res.status(200).json({
      success: true,
      message: `উত্তরপত্র ম্যানুয়াল যাচাই সম্পন্ন। নতুন স্কোর: ${newScore}`,
      data: { score: newScore, answers: updatedAnswers }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'ম্যানুয়াল যাচাই সংরক্ষণে সমস্যা: ' + error.message });
  }
};

exports.addQuizQuestion = async (req, res) => {
  try {
    const payload = {
      questionKey: req.body.questionKey || `custom_${Date.now()}`,
      questionType: req.body.questionType || 'custom',
      order: Number(req.body.order) || 99,
      question: String(req.body.question || '').trim(),
      category: req.body.category || 'সাধারণ জ্ঞান',
      placeholder: req.body.placeholder || 'Write answer in English',
      options: Array.isArray(req.body.options) ? req.body.options : [],
      correctAnswer: String(req.body.correctAnswer || '').trim(),
      marks: Number(req.body.marks) || 1,
      isActive: req.body.isActive !== false
    };

    if (getDBStatus()) {
      const created = await QuizQuestion.create(payload);
      return res.status(201).json({ success: true, message: 'প্রশ্ন যুক্ত হয়েছে।', data: created });
    }
    const q = { _id: 'iq_' + Date.now(), ...payload };
    store.questions.push(q);
    return res.status(201).json({ success: true, message: 'প্রশ্ন যুক্ত হয়েছে।', data: q });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'প্রশ্ন যুক্ত করতে সমস্যা: ' + err.message });
  }
};

exports.updateQuizQuestion = async (req, res) => {
  try {
    const id = req.params.id;
    const updates = {
      question: req.body.question !== undefined ? String(req.body.question).trim() : undefined,
      category: req.body.category,
      placeholder: req.body.placeholder,
      correctAnswer: req.body.correctAnswer !== undefined ? String(req.body.correctAnswer).trim() : undefined,
      options: req.body.options,
      marks: req.body.marks !== undefined ? Number(req.body.marks) : undefined,
      isActive: req.body.isActive
    };
    Object.keys(updates).forEach(k => updates[k] === undefined && delete updates[k]);

    if (getDBStatus()) {
      const updated = await QuizQuestion.findByIdAndUpdate(id, { $set: updates }, { new: true });
      if (updated) {
        return res.status(200).json({ success: true, message: 'প্রশ্ন আপডেট হয়েছে।', data: updated });
      }
    }

    const idx = store.questions.findIndex(q => String(q._id) === String(id));
    if (idx !== -1) {
      Object.assign(store.questions[idx], updates);
    }
    return res.status(200).json({ success: true, message: 'প্রশ্ন আপডেট হয়েছে।' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'প্রশ্ন আপডেট ব্যর্থ: ' + err.message });
  }
};

exports.deleteQuizQuestion = async (req, res) => {
  try {
    const id = req.params.id;
    if (getDBStatus()) {
      await QuizQuestion.findByIdAndDelete(id);
    }
    const idx = store.questions.findIndex(q => String(q._id) === String(id));
    if (idx !== -1) {
      store.questions.splice(idx, 1);
    }
    return res.status(200).json({ success: true, message: 'প্রশ্ন মুছে ফেলা হয়েছে।' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'প্রশ্ন মুছতে ব্যর্থ: ' + err.message });
  }
};

// 11. Publish Quiz Results & Trigger Result Emails
exports.publishQuizResults = async (req, res) => {
  try {
    store.settings.isQuizResultsPublished = true;
    if (getDBStatus()) {
      try {
        await WebsiteSettings.findOneAndUpdate(
          { key: 'global_settings' },
          { $set: { isQuizResultsPublished: true } },
          { upsert: true, new: true }
        );
      } catch (err) {
        console.error('Settings update error:', err.message);
      }
    }

    let emailsSent = 0;

    let attempts = [];
    if (getDBStatus()) {
      try {
        attempts = await QuizAttempt.find().sort({ score: -1, completionTime: 1 }).lean();
      } catch {}
    }
    if ((!attempts || attempts.length === 0) && store.attempts) {
      attempts = [...store.attempts].sort((a, b) => (b.score || 0) - (a.score || 0) || (a.completionTime || 0) - (b.completionTime || 0));
    }

    // Registrations for father email
    let registrations = [];
    if (getDBStatus()) {
      try {
        registrations = await Registration.find().lean();
      } catch {}
    }
    if ((!registrations || registrations.length === 0) && store.registrations) {
      registrations = store.registrations;
    }
    const regMap = {};
    registrations.forEach(r => {
      regMap[String(r._id)] = r;
      if (r.registrationNumber) regMap[r.registrationNumber] = r;
    });

    for (let i = 0; i < attempts.length; i++) {
      const att = attempts[i];
      const reg = regMap[String(att.registrationId)];
      const fatherEmail = reg?.email;
      const fatherName = reg?.friendName || 'সম্মানিত বন্ধু';
      const rank = i + 1;
      const isTopThree = rank <= 3;

      if (fatherEmail) {
        try {
          await sendQuizResultEmail({
            toEmail: fatherEmail,
            fatherName,
            childName: att.childName,
            score: att.score,
            totalMarks: att.totalMarks || 20,
            rank,
            isTopThree
          });
          emailsSent += 1;
        } catch (e) {
          console.error(`Failed to send result email to ${fatherEmail}:`, e.message);
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `কুইজের ফলাফল সফলভাবে প্রকাশিত হয়েছে। ${emailsSent} জন অভিভাবককে ফলাফল ইমেইল পাঠানো হয়েছে।`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// 12. Unpublish Quiz Results
exports.unpublishQuizResults = async (req, res) => {
  try {
    store.settings.isQuizResultsPublished = false;
    if (getDBStatus()) {
      try {
        await WebsiteSettings.findOneAndUpdate(
          { key: 'global_settings' },
          { $set: { isQuizResultsPublished: false } },
          { upsert: true, new: true }
        );
      } catch (err) {
        console.error('Settings update error:', err.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'কুইজের ফলাফল অপ্রকাশিত করা হয়েছে।'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
