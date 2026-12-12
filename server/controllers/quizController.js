const Registration = require('../models/Registration');
const QuizQuestion = require('../models/QuizQuestion');
const QuizAttempt = require('../models/QuizAttempt');
const WebsiteSettings = require('../models/WebsiteSettings');
const { getDBStatus } = require('../config/db');
const store = require('../utils/store');
const { DEFAULT_QUIZ_QUESTIONS } = require('../utils/defaultQuizQuestions');

// Helper: Load active quiz questions (auto-seeds 20 default questions into DB if needed)
const getActiveQuizQuestions = async () => {
  if (getDBStatus()) {
    try {
      const keyedCount = await QuizQuestion.countDocuments({ questionKey: { $exists: true, $ne: null } });
      if (keyedCount === 0) {
        await QuizQuestion.deleteMany({ questionKey: { $exists: false } });
        await QuizQuestion.insertMany(DEFAULT_QUIZ_QUESTIONS);
      }
      const dbQs = await QuizQuestion.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
      if (dbQs.length > 0) return dbQs;
    } catch (err) {
      console.error('getActiveQuizQuestions error:', err.message);
    }
  }
  return DEFAULT_QUIZ_QUESTIONS.filter(q => q.isActive);
};

// Helper: Distractor generator for Father questions (safe, no private data leaking)
const getDistractors = (type, correctAnswer) => {
  const pools = {
    profession: ['শিক্ষকতা', 'ব্যবসা', 'আইনজীবী', 'চিকিৎসক', 'সরকারি চাকরি', 'বেসরকারি চাকরি', 'প্রকৌশলী'],
    degree: ['দাখিল', 'আলিম', 'ফাজিল', 'কামিল', 'স্নাতক', 'স্নাতকোত্তর', 'পিএইচডি'],
    kamilSubject: ['আদব', 'ফিকহ', 'তাফসির', 'হাদিস'],
    district: ['চট্টগ্রাম', 'ঢাকা', 'কুমিল্লা', 'ফেনী', 'কক্সবাজার', 'সিলেট', 'নোয়াখালী']
  };

  const pool = pools[type] || ['বিকল্প ক', 'বিকল্প খ', 'বিকল্প গ'];
  const filtered = pool.filter(item => item !== correctAnswer);
  const shuffled = filtered.sort(() => 0.5 - Math.random()).slice(0, 3);
  return [...shuffled, correctAnswer].sort(() => 0.5 - Math.random());
};

// 1. Verify Child Eligibility (CLOSED)
exports.verifyChild = async (req, res) => {
  return res.status(403).json({
    success: false,
    message: 'কুইজ প্রতিযোগিতায় অংশগ্রহণের সময়সীমা সমাপ্ত হয়েছে। নতুন করে অংশগ্রহণ করা যাবে না।'
  });
};

exports._verifyChildLegacy = async (req, res) => {
  try {
    const { mobile, childName } = req.body;

    if (!mobile || !childName) {
      return res.status(400).json({
        success: false,
        message: 'বাবার মোবাইল নম্বর ও সন্তানের নাম প্রদান আবশ্যক।'
      });
    }

    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanChildName = childName.trim();

    // 1. Find Father's Registration
    let reg = store.registrations.find(r => r.mobile === cleanMobile);
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findOne({ mobile: cleanMobile });
      } catch {}
    }

    if (!reg) {
      return res.status(404).json({
        success: false,
        message: 'প্রদত্ত মোবাইল নম্বর দিয়ে কোনো রেজিস্ট্রেশন পাওয়া যায়নি।'
      });
    }

    // 2. Check if child is in family members
    const matchingChild = reg.familyMembers.find(m => {
      const isNameMatch = m.name.toLowerCase().includes(cleanChildName.toLowerCase()) || 
                          cleanChildName.toLowerCase().includes(m.name.toLowerCase());
      const isChildRelation = ['ছেলে', 'মেয়ে', 'সন্তান'].includes(m.relationship);
      return isNameMatch && isChildRelation;
    });

    if (!matchingChild) {
      return res.status(403).json({
        success: false,
        message: 'প্রদত্ত পিতা ও সন্তানের তথ্যের মিল পাওয়া যায়নি অথবা সন্তান হিসেবে নিবন্ধিত নয়।'
      });
    }

    // 3. Enforce: Only ONE child per family can participate + no duplicate attempt
    const childIdentifier = `${cleanMobile}_${matchingChild.name.toLowerCase().replace(/\s+/g, '')}`;
    let familyAttempt = store.attempts.find(a =>
      String(a.registrationId) === String(reg._id) ||
      String(a.childIdentifier || '').startsWith(`${cleanMobile}_`)
    );
    if (!familyAttempt && getDBStatus()) {
      try {
        familyAttempt = await QuizAttempt.findOne({
          $or: [
            { registrationId: reg._id },
            { registrationId: String(reg._id) },
            { childIdentifier: new RegExp('^' + cleanMobile + '_') }
          ]
        });
      } catch {}
    }

    if (familyAttempt) {
      if (familyAttempt.childIdentifier !== childIdentifier) {
        return res.status(409).json({
          success: false,
          message: `একই পরিবার থেকে শুধুমাত্র একজন সন্তান কুইজে অংশগ্রহণ করতে পারবে। এই পরিবার থেকে (${familyAttempt.childName}) ইতিমধ্যে অংশগ্রহণ করেছে।`
        });
      }
      if (['Completed', 'Expired'].includes(familyAttempt.attemptStatus)) {
        return res.status(409).json({
          success: false,
          message: 'এই সন্তান ইতিমধ্যে কুইজে অংশগ্রহণ সম্পন্ন করেছে। দ্বিতীয়বার অংশগ্রহণের সুযোগ নেই।'
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: 'তথ্য সফলভাবে যাচাইকৃত। কুইজে অংশগ্রহণের অনুমতি দেওয়া হলো।',
      data: {
        registrationId: reg._id,
        childName: matchingChild.name,
        childIdentifier,
        fatherName: reg.friendName
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'যাচাই প্রক্রিয়ায় সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 2. Start Quiz & Get Questions (CLOSED)
exports.startQuiz = async (req, res) => {
  return res.status(403).json({
    success: false,
    message: 'কুইজ প্রতিযোগিতায় অংশগ্রহণের সময়সীমা সমাপ্ত হয়েছে।'
  });
};

exports._startQuizLegacy = async (req, res) => {
  try {
    const { registrationId, childName, childIdentifier } = req.body;

    if (!childIdentifier || !registrationId) {
      return res.status(400).json({
        success: false,
        message: 'অংশগ্রহণকারীর তথ্য অসম্পূর্ণ।'
      });
    }

    let attempt = store.attempts.find(a => a.childIdentifier === childIdentifier);
    if (!attempt && getDBStatus()) {
      try {
        attempt = await QuizAttempt.findOne({ childIdentifier });
      } catch {}
    }

    // Enforce one child per family even on direct /quiz/start calls
    if (!attempt) {
      let otherFamilyAttempt = store.attempts.find(a =>
        String(a.registrationId) === String(registrationId) && a.childIdentifier !== childIdentifier
      );
      if (!otherFamilyAttempt && getDBStatus()) {
        try {
          otherFamilyAttempt = await QuizAttempt.findOne({
            $or: [{ registrationId }, { registrationId: String(registrationId) }],
            childIdentifier: { $ne: childIdentifier }
          });
        } catch {}
      }
      if (otherFamilyAttempt) {
        return res.status(409).json({
          success: false,
          message: `একই পরিবার থেকে শুধুমাত্র একজন সন্তান কুইজে অংশগ্রহণ করতে পারবে। এই পরিবার থেকে (${otherFamilyAttempt.childName}) ইতিমধ্যে অংশগ্রহণ করেছে।`
        });
      }
    }

    const now = new Date();
    const durationMinutes = 20;
    const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);

    if (!attempt) {
      let savedAtt = null;
      if (getDBStatus()) {
        try {
          const newAtt = new QuizAttempt({
            registrationId,
            childName,
            childIdentifier,
            startedAt: now,
            expiresAt,
            attemptStatus: 'InProgress',
            answers: [],
            score: 0,
            totalMarks: 0,
            completionTime: 0
          });
          savedAtt = await newAtt.save();
        } catch (err) {
          console.error('QuizAttempt save error:', err.message);
        }
      }

      attempt = {
        _id: savedAtt ? savedAtt._id.toString() : 'att_' + Date.now(),
        registrationId,
        childName,
        childIdentifier,
        startedAt: now,
        expiresAt,
        attemptStatus: 'InProgress',
        answers: [],
        score: 0,
        totalMarks: 0,
        completionTime: 0
      };
      store.attempts.push(attempt);
    } else if (attempt.attemptStatus !== 'InProgress') {
      return res.status(409).json({
        success: false,
        message: 'এই কুইজ ইতিমধ্যে সমাপ্ত হয়েছে।'
      });
    }

    // Load father's registration to dynamically build Father Questions
    let reg = store.registrations.find(r => String(r._id) === String(registrationId));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(registrationId);
      } catch {}
    }

    // Load active questions from DB (or default 20 questions)
    const activeQuestions = await getActiveQuizQuestions();
    const finalQuestions = activeQuestions.map((q, idx) => ({
      id: q.questionKey || String(q._id || `q_${idx}`),
      type: q.questionType || (String(q.questionKey || '').startsWith('common_') ? 'common' : 'reg'),
      question: q.question,
      placeholder: q.placeholder || 'Write answer in English',
      marks: q.marks || 1
    }));

    const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000));

    return res.status(200).json({
      success: true,
      data: {
        attemptId: attempt._id,
        childName,
        expiresAt: attempt.expiresAt,
        remainingSeconds,
        questions: finalQuestions
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'কুইজ শুরু করতে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 3. Submit Quiz & Backend Scoring (CLOSED)
exports.submitQuiz = async (req, res) => {
  return res.status(403).json({
    success: false,
    message: 'কুইজ প্রতিযোগিতায় অংশগ্রহণের সময়সীমা সমাপ্ত হয়েছে।'
  });
};

exports._submitQuizLegacy = async (req, res) => {
  try {
    const { attemptId, childIdentifier, answers = [] } = req.body;

    let attempt = store.attempts.find(a => 
      String(a._id) === String(attemptId) || a.childIdentifier === childIdentifier
    );
    if (!attempt && getDBStatus()) {
      try {
        attempt = await QuizAttempt.findOne({ 
          $or: [{ _id: attemptId }, { childIdentifier }] 
        });
      } catch {}
    }

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: 'কুইজ রেকর্ডটি পাওয়া যায়নি।'
      });
    }

    if (attempt.attemptStatus === 'Completed') {
      return res.status(200).json({
        success: true,
        message: 'কুইজ ইতিমধ্যে জমা নেওয়া হয়েছে।',
        score: attempt.score,
        totalMarks: attempt.totalMarks
      });
    }

    const now = new Date();
    const isExpired = now.getTime() > new Date(attempt.expiresAt).getTime() + 15000;

    let reg = store.registrations.find(r => String(r._id) === String(attempt.registrationId));
    if (!reg && getDBStatus()) {
      try {
        reg = await Registration.findById(attempt.registrationId);
      } catch {}
    }

    const activeQuestions = await getActiveQuizQuestions();
    const customAnswerMap = {};
    activeQuestions.forEach(q => {
      const key = q.questionKey || String(q._id);
      if (q.correctAnswer) customAnswerMap[key] = q.correctAnswer;
    });

    let totalScore = 0;
    const totalPossibleMarks = activeQuestions.length || 20;
    const evaluatedAnswers = [];

    const toEnglishDigits = (str) => {
      const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
      return String(str || '').replace(/[০-৯]/g, (w) => banglaDigits.indexOf(w));
    };

    const normalizeText = (str) => {
      return toEnglishDigits(str)
        .toLowerCase()
        .replace(/[.,\-_'’"`()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const degreeAliases = {
      'দাখিল': ['dakhil', 'ssc'],
      'আলিম': ['alim', 'hsc'],
      'ফাজিল': ['fazil', 'degree', 'ba', 'honours'],
      'কামিল': ['kamil', 'masters', 'ma'],
      'স্নাতক': ['snatok', 'bachelor', 'honours', 'honors', 'ba', 'bsc', 'bba', 'bcom', 'graduate', 'degree'],
      'স্নাতকোত্তর': ['snatokottor', 'masters', 'master', 'ma', 'msc', 'mba', 'mcom', 'postgraduate'],
      'এমফিল': ['mphil', 'm phil'],
      'পিএইচডি': ['phd', 'ph d', 'doctorate'],
      'অন্যান্য': ['other', 'others']
    };

    const matchDegree = (expectedRaw, submittedRaw, kamilSubjectRaw = '') => {
      const sub = normalizeText(submittedRaw);
      const exp = normalizeText(expectedRaw);
      if (!sub || !exp) return false;
      if (sub === exp) return true;
      const aliases = degreeAliases[String(expectedRaw || '').trim()] || [];
      if (aliases.some(a => sub === a || sub.includes(a))) return true;
      if (kamilSubjectRaw) {
        const subNorm = normalizeText(kamilSubjectRaw);
        if (subNorm && (sub === subNorm || sub.includes(subNorm))) return true;
      }
      return false;
    };

    const evaluateAnswer = (questionId, submittedRaw) => {
      const subNorm = normalizeText(submittedRaw);
      if (!subNorm) return false;

      if (questionId === 'common_1') {
        return ['muhammad', 'mohammad', 'rasul', 'prophet', 'nabi', 'messenger'].some(k => subNorm.includes(k));
      }
      if (questionId === 'common_2') {
        return ['kabira', 'kobira', 'major', 'great', 'biggest', 'boro', 'bada'].some(k => subNorm.includes(k));
      }
      if (questionId === 'common_3') {
        return ['allah', 'parent', 'father', 'mother', 'ma baba', 'baba ma', 'abbu', 'ammu'].some(k => subNorm.includes(k));
      }

      if (!reg) return false;

      if (questionId === 'reg_mother_mobile') {
        const subDigits = toEnglishDigits(submittedRaw).replace(/\D/g, '');
        const expDigits = toEnglishDigits(reg.motherMobile || '').replace(/\D/g, '');
        if (!subDigits || !expDigits) return false;
        return subDigits.slice(-10) === expDigits.slice(-10);
      }

      const getAgeYears = (dobStr, storedAge) => {
        if (dobStr) {
          const dob = new Date(dobStr);
          if (!isNaN(dob.getTime())) {
            const today = new Date();
            let age = today.getFullYear() - dob.getFullYear();
            const m = today.getMonth() - dob.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
            if (age >= 0) return age;
          }
        }
        const d = toEnglishDigits(storedAge || '').replace(/\D/g, '');
        return d ? Number(d) : null;
      };

      if (questionId === 'reg_father_age') {
        const subDigits = toEnglishDigits(submittedRaw).replace(/\D/g, '');
        const expectedYears = getAgeYears(reg.fatherDob, reg.fatherAge);
        return Boolean(subDigits && expectedYears !== null && Number(subDigits) === expectedYears);
      }

      if (questionId === 'reg_mother_age') {
        const subDigits = toEnglishDigits(submittedRaw).replace(/\D/g, '');
        const expectedYears = getAgeYears(reg.motherDob, reg.motherAge);
        return Boolean(subDigits && expectedYears !== null && Number(subDigits) === expectedYears);
      }

      if (questionId === 'reg_father_degree') {
        return matchDegree(reg.highestDegree, submittedRaw, reg.kamilSubject);
      }

      if (questionId === 'reg_mother_degree') {
        return matchDegree(reg.motherDegree, submittedRaw, reg.motherKamilSubject);
      }

      const fieldMap = {
        reg_father_name: reg.friendName,
        reg_mother_name: reg.motherName,
        reg_father_institution: reg.fatherDegreeInstitution,
        reg_mother_institution: reg.motherDegreeInstitution,
        reg_village_ward: reg.villageOrWard,
        reg_post_office: reg.postOffice,
        reg_paternal_grandfather: reg.paternalGrandfatherName,
        reg_paternal_grandmother: reg.paternalGrandmotherName,
        reg_maternal_grandmother: reg.maternalGrandmotherName,
        reg_maternal_grandfather: reg.maternalGrandfatherName,
        reg_father_profession: reg.profession,
        reg_mother_profession: reg.motherProfession
      };

      const expectedVal = fieldMap[questionId];
      if (expectedVal) {
        const expNorm = normalizeText(expectedVal);
        if (expNorm && subNorm === expNorm) return true;
      }

      // Fallback to custom correctAnswer if admin added/edited a custom question
      if (customAnswerMap[questionId]) {
        const expCustom = normalizeText(customAnswerMap[questionId]);
        if (expCustom && subNorm === expCustom) return true;
      }

      return false;
    };

    answers.forEach(ans => {
      const selected = String(ans.selectedOption || '').trim();
      if (!selected) return;
      const isCorrect = evaluateAnswer(ans.questionId, selected);
      if (isCorrect) {
        totalScore += 1;
      }
      evaluatedAnswers.push({
        questionId: ans.questionId,
        selectedOption: selected,
        isCorrect: !!isCorrect,
        marksObtained: isCorrect ? 1 : 0
      });
    });

    const completionSeconds = Math.max(1, Math.round((now.getTime() - new Date(attempt.startedAt).getTime()) / 1000));

    attempt.submittedAt = now;
    attempt.answers = evaluatedAnswers;
    attempt.score = totalScore;
    attempt.totalMarks = totalPossibleMarks;
    attempt.completionTime = completionSeconds;
    attempt.attemptStatus = isExpired ? 'Expired' : 'Completed';

    if (getDBStatus()) {
      try {
        await QuizAttempt.updateOne(
          { childIdentifier: attempt.childIdentifier },
          {
            $set: {
              submittedAt: now,
              answers: evaluatedAnswers,
              score: totalScore,
              totalMarks: attempt.totalMarks,
              completionTime: completionSeconds,
              attemptStatus: attempt.attemptStatus
            }
          }
        );
      } catch (err) {
        console.error('QuizAttempt update error:', err.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'কুইজ সফলভাবে সমাপ্ত হয়েছে।',
      data: {
        score: totalScore,
        totalMarks: attempt.totalMarks,
        completionTime: completionSeconds,
        attemptStatus: attempt.attemptStatus
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'কুইজ জমা দিতে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 4. Public Quiz Results (Published Only)
exports.getPublicResults = async (req, res) => {
  try {
    let isPublished = Boolean(store.settings.isQuizResultsPublished);
    if (getDBStatus()) {
      try {
        const s = await WebsiteSettings.findOne({ key: 'global_settings' }).lean();
        if (s && s.isQuizResultsPublished !== undefined) {
          isPublished = Boolean(s.isQuizResultsPublished);
        }
      } catch {}
    }

    if (!isPublished) {
      return res.status(200).json({
        success: true,
        isPublished: false,
        message: 'কুইজ প্রতিযোগিতার চূড়ান্ত ফলাফল এখনো প্রকাশ করা হয়নি।'
      });
    }

    // Rank attempts: score desc, completionTime asc
    let attempts = [];
    if (getDBStatus()) {
      try {
        attempts = await QuizAttempt.find({ attemptStatus: { $in: ['Completed', 'Expired'] } })
          .sort({ score: -1, completionTime: 1 })
          .lean();
      } catch (err) {
        console.error('QuizAttempt getPublicResults query error:', err.message);
      }
    }

    if ((!attempts || attempts.length === 0) && store.attempts) {
      attempts = [...store.attempts]
        .filter(a => ['Completed', 'Expired'].includes(a.attemptStatus))
        .sort((a, b) => (b.score || 0) - (a.score || 0) || (a.completionTime || 0) - (b.completionTime || 0));
    }

    // Load registrations for father name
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

    const rankings = attempts.map((att, idx) => {
      const minutes = Math.floor((att.completionTime || 0) / 60);
      const seconds = (att.completionTime || 0) % 60;
      const reg = regMap[String(att.registrationId)];
      return {
        rank: idx + 1,
        childName: att.childName,
        fatherName: reg?.friendName || 'সম্মানিত অভিভাবক',
        score: att.score || 0,
        totalMarks: att.totalMarks || 20,
        completionTime: `${minutes} মিনিট ${seconds} সেকেন্ড`,
        isWinner: idx < 3
      };
    });

    return res.status(200).json({
      success: true,
      isPublished: true,
      data: rankings
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'ফলাফল লোড করতে সমস্যা হয়েছে: ' + error.message
    });
  }
};
