const Registration = require('../models/Registration');
const { getDBStatus } = require('../config/db');
const store = require('../utils/store');

// Helper to generate unique registration number: AUP-2026-XXXX
const generateRegNumber = async () => {
  const year = 2026;
  let maxSerial = 1000;

  if (store.registrations && store.registrations.length > 0) {
    store.registrations.forEach(r => {
      const m = String(r.registrationNumber || '').match(/(\d{4})$/);
      if (m) maxSerial = Math.max(maxSerial, Number(m[1]));
    });
  }

  if (getDBStatus()) {
    try {
      const latestDocs = await Registration.find({}, { registrationNumber: 1 }).lean();
      latestDocs.forEach(r => {
        const m = String(r.registrationNumber || '').match(/(\d{4})$/);
        if (m) maxSerial = Math.max(maxSerial, Number(m[1]));
      });
    } catch {}
  }

  return `AUP-${year}-${maxSerial + 1}`;
};

// 1. Submit Registration (Public - CLOSED)
exports.createRegistration = async (req, res) => {
  return res.status(403).json({
    success: false,
    message: 'বার্ষিক মিলনমেলা–২০২৬-এর অনলাইন রেজিস্ট্রেশন কার্যক্রম সমাপ্ত হয়েছে। নতুন করে রেজিস্ট্রেশন করা যাবে না।'
  });
};

// Legacy createRegistration kept below if needed
exports._createRegistrationLegacy = async (req, res) => {
  try {
    const {
      friendName,
      mobile,
      email,
      profession,
      highestDegree,
      kamilSubject,
      fatherDegreeInstitution,
      fatherDob,
      fatherAge,
      motherName,
      motherMobile,
      motherDegree,
      motherDegreeInstitution,
      motherProfession,
      motherDob,
      motherAge,
      villageOrWard,
      postOffice,
      paternalGrandfatherName,
      paternalGrandmotherName,
      maternalGrandfatherName,
      maternalGrandmotherName,
      presentAddress,
      permanentAddress,
      familyMembers = [],
      paymentMethod = 'বিকাশ',
      transactionId,
      paymentDate,
      senderMobile,
      receiptUrl,
      cashReceiver
    } = req.body;

    // Basic Validation
    if (!friendName || !mobile || !email || !profession || !highestDegree || !presentAddress || !permanentAddress) {
      return res.status(400).json({
        success: false,
        message: 'অনুগ্রহ করে সকল আবশ্যকীয় তথ্য সঠিকভাবে পূরণ করুন।'
      });
    }

    if (highestDegree === 'কামিল' && !kamilSubject) {
      return res.status(400).json({
        success: false,
        message: 'কামিলের বিষয় নির্বাচন করা আবশ্যক।'
      });
    }

    // Check payment method types
    const isCashPayment = Boolean(
      paymentMethod && (
        paymentMethod.includes('হাতে') ||
        paymentMethod.includes('ক্যাশ') ||
        paymentMethod.toLowerCase().includes('cash')
      )
    );

    const isBankPayment = Boolean(
      paymentMethod && (
        paymentMethod.includes('ব্যাংক') ||
        paymentMethod.toLowerCase().includes('bank')
      )
    );

    if (isCashPayment) {
      if (!cashReceiver || !cashReceiver.trim()) {
        return res.status(400).json({
          success: false,
          message: 'হাতে হাতে ক্যাশ ফি জমার ক্ষেত্রে কার কাছে টাকা জমা দিয়েছেন তাঁর নাম প্রদান করা আবশ্যক।'
        });
      }
    } else if (isBankPayment) {
      // ব্যাংক জমা: ডিপোজিট স্লিপের ছবি বাধ্যতামূলক, প্রেরক মোবাইল বা TrxID বাধ্যতামূলক নয়
      if (!receiptUrl || !receiptUrl.trim()) {
        return res.status(400).json({
          success: false,
          message: 'ব্যাংক একাউন্টে ফি জমার ক্ষেত্রে ব্যাংক ডিপোজিট স্লিপের ছবি আপলোড করা আবশ্যক।'
        });
      }
    } else {
      // বিকাশ: রসিদ/স্ক্রিনশট দিলে TrxID লাগবে না, অথবা TrxID দিতে পারে
      const hasReceipt = Boolean(receiptUrl && receiptUrl.trim());
      const hasTrx = Boolean(transactionId && transactionId.trim());

      if (!hasReceipt && !hasTrx) {
        return res.status(400).json({
          success: false,
          message: 'বিকাশ পেমেন্টের ট্রানজ্যাকশন আইডি (TrxID) প্রদান করুন অথবা পেমেন্ট রসিদ/স্ক্রিনশটের ছবি আপলোড করুন।'
        });
      }

      if (!hasReceipt && (!senderMobile || !senderMobile.trim())) {
        return res.status(400).json({
          success: false,
          message: 'বিকাশ প্রেরক মোবাইল নম্বর প্রদান করুন।'
        });
      }
    }

    const cleanMobile = mobile.replace(/\D/g, '');

    // Check duplicate mobile registration
    let existing = store.registrations.find(r => r.mobile === cleanMobile);
    if (!existing && getDBStatus()) {
      try {
        existing = await Registration.findOne({ mobile: cleanMobile });
      } catch {}
    }

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'এই মোবাইল নম্বর দিয়ে ইতিমধ্যে রেজিস্ট্রেশন করা হয়েছে। সংশোধনের জন্য সমন্বয়কের সাথে যোগাযোগ করুন।'
      });
    }

    // Participant Calculation: 1 (Friend) + familyMembers.length
    // (৩ বছরের শিশুর জন্য কোনো ফি লাগবে না)
    const cleanFamilyMembers = Array.isArray(familyMembers) ? familyMembers.map(m => ({
      name: String(m.name || '').trim(),
      age: Number(m.age) || 1,
      gender: m.gender || 'পুরুষ',
      relationship: m.relationship || 'অন্যান্য'
    })) : [];

    const freeChildrenCount = cleanFamilyMembers.filter(m => {
      const isChild = ['ছেলে', 'মেয়ে', 'অন্যান্য'].includes(m.relationship) && m.relationship !== 'স্ত্রী';
      return isChild && m.age > 0 && m.age <= 3;
    }).length;

    const participantCount = 1 + cleanFamilyMembers.length;
    const payingCount = Math.max(1, participantCount - freeChildrenCount);
    const totalFee = payingCount * 1000;
    const registrationNumber = await generateRegNumber();

    const calculateAgeYears = (dobStr) => {
      if (!dobStr) return '';
      const dob = new Date(dobStr);
      if (isNaN(dob.getTime())) return '';
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
      return age >= 0 ? String(age) : '';
    };

    const computedFatherAge = calculateAgeYears(fatherDob) || (fatherAge || '').trim();
    const computedMotherAge = calculateAgeYears(motherDob) || (motherAge || '').trim();

    const registrationData = {
      registrationNumber,
      friendName: friendName.trim(),
      mobile: cleanMobile,
      email: email.trim().toLowerCase(),
      profession: profession.trim(),
      highestDegree,
      kamilSubject: highestDegree === 'কামিল' ? kamilSubject : null,
      fatherDegreeInstitution: (fatherDegreeInstitution || '').trim(),
      fatherDob: (fatherDob || '').trim(),
      fatherAge: computedFatherAge,
      motherName: (motherName || '').trim(),
      motherMobile: (motherMobile || '').replace(/\D/g, ''),
      motherDegree: (motherDegree || '').trim(),
      motherDegreeInstitution: (motherDegreeInstitution || '').trim(),
      motherProfession: (motherProfession || '').trim(),
      motherDob: (motherDob || '').trim(),
      motherAge: computedMotherAge,
      villageOrWard: (villageOrWard || '').trim(),
      postOffice: (postOffice || '').trim(),
      paternalGrandfatherName: (paternalGrandfatherName || '').trim(),
      paternalGrandmotherName: (paternalGrandmotherName || '').trim(),
      maternalGrandfatherName: (maternalGrandfatherName || '').trim(),
      maternalGrandmotherName: (maternalGrandmotherName || '').trim(),
      presentAddress: presentAddress.trim(),
      permanentAddress: permanentAddress.trim(),
      familyMembers: cleanFamilyMembers,
      participantCount,
      totalFee,
      paymentMethod: (paymentMethod || 'বিকাশ').trim(),
      cashReceiver: (cashReceiver || '').trim(),
      transactionId: (transactionId && transactionId.trim()) 
        ? transactionId.trim() 
        : (isCashPayment ? `CASH-${cleanMobile.slice(-4)}` : ''),
      paymentDate: paymentDate || new Date(),
      senderMobile: (senderMobile && senderMobile.trim()) ? senderMobile.trim() : cleanMobile,
      receiptUrl: receiptUrl || null,
      paymentStatus: 'Pending',
      registrationStatus: 'অপেক্ষমাণ',
      confirmationEmailStatus: 'Not Sent',
      emailDeliveryLog: [],
      createdAt: new Date().toISOString()
    };

    // Save to MongoDB
    let savedDoc = null;
    if (getDBStatus()) {
      try {
        const reg = new Registration(registrationData);
        savedDoc = await reg.save();
      } catch (err) {
        console.error('MongoDB registration save error:', err.message);
        return res.status(500).json({
          success: false,
          message: 'ডাটাবেজে তথ্য সংরক্ষণে ত্রুটি: ' + err.message
        });
      }
    } else {
      return res.status(500).json({
        success: false,
        message: 'ডাটাবেজের সাথে সংযোগ স্থাপন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
      });
    }

    registrationData._id = savedDoc ? savedDoc._id.toString() : 'reg_' + Date.now();
    store.registrations.push(registrationData);

    return res.status(201).json({
      success: true,
      message: 'রেজিস্ট্রেশন সফলভাবে সংরক্ষিত হয়েছে।',
      data: {
        registrationNumber: registrationData.registrationNumber,
        friendName: registrationData.friendName,
        participantCount: registrationData.participantCount,
        totalFee: registrationData.totalFee,
        paymentStatus: registrationData.paymentStatus,
        registrationStatus: registrationData.registrationStatus
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'রেজিস্ট্রেশন প্রক্রিয়াকরণে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 2. Public Registration Status Lookup (Strictly Privacy Compliant & Flexible Search)
exports.getRegistrationStatus = async (req, res) => {
  try {
    const rawParam = String(req.params.registrationNumber || '').trim();
    if (!rawParam) {
      return res.status(400).json({
        success: false,
        message: 'রেজিস্ট্রেশন নম্বর বা মোবাইল নম্বর প্রদান করুন।'
      });
    }

    // 1. Convert Bengali digits to English digits
    const banglaToEnglishMap = { '০':'0', '১':'1', '২':'2', '৩':'3', '৪':'4', '৫':'5', '৬':'6', '৭':'7', '৮':'8', '৯':'9' };
    const convertedInput = rawParam.replace(/[০-৯]/g, d => banglaToEnglishMap[d]).trim();
    const upperInput = convertedInput.toUpperCase();
    const digitsOnly = convertedInput.replace(/\D/g, '');

    // Possible search variants
    const searchVariants = [upperInput];

    // If format like AUP20261001 without hyphens -> convert to AUP-2026-1001
    const aupMatch = upperInput.match(/^AUP[ -]?2026[ -]?(\d{4})$/);
    if (aupMatch) {
      searchVariants.push(`AUP-2026-${aupMatch[1]}`);
    }

    // If user entered only serial number (e.g. 1001)
    if (/^\d{4}$/.test(convertedInput)) {
      searchVariants.push(`AUP-2026-${convertedInput}`);
    }

    const isMobileQuery = digitsOnly.length >= 10 && digitsOnly.length <= 11;

    let reg = null;

    // First try store
    reg = store.registrations.find(r => {
      const matchReg = r.registrationNumber && searchVariants.includes(r.registrationNumber.toUpperCase());
      const matchMobile = isMobileQuery && r.mobile && r.mobile.replace(/\D/g, '').endsWith(digitsOnly.slice(-10));
      return matchReg || matchMobile;
    });

    // If not in store, query MongoDB
    if (!reg && getDBStatus()) {
      try {
        const queryConditions = [];

        // Exact match or regex on searchVariants
        searchVariants.forEach(variant => {
          queryConditions.push({ registrationNumber: new RegExp('^' + variant.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + '$', 'i') });
        });

        // Search by mobile if 10-11 digits
        if (isMobileQuery) {
          queryConditions.push({ mobile: new RegExp(digitsOnly.slice(-10) + '$') });
        }

        reg = await Registration.findOne({ $or: queryConditions }).lean();
      } catch (dbErr) {
        console.error('Registration status query error:', dbErr.message);
      }
    }

    if (!reg) {
      return res.status(404).json({
        success: false,
        message: 'প্রদত্ত তথ্য অনুযায়ী কোনো রেজিস্ট্রেশন রেকর্ড পাওয়া যায়নি। অনুগ্রহ করে রেজিস্ট্রেশন নম্বর বা মোবাইল নম্বর সঠিকভাবে পরীক্ষা করুন।'
      });
    }

    // Mask mobile for privacy (e.g. 01819***608)
    const rawMobile = String(reg.mobile || '');
    const cleanMob = rawMobile.replace(/\D/g, '');
    const maskedMobile = cleanMob.length >= 7 
      ? `${cleanMob.slice(0, 5)}***${cleanMob.slice(-3)}`
      : '***';

    // Mask Transaction ID if exists
    const rawTrx = String(reg.transactionId || '');
    const maskedTrx = rawTrx && rawTrx !== 'N/A' && !rawTrx.startsWith('CASH-')
      ? (rawTrx.length > 4 ? `***${rawTrx.slice(-4)}` : rawTrx)
      : null;

    // Strictly return only privacy-safe fields:
    return res.status(200).json({
      success: true,
      data: {
        registrationNumber: reg.registrationNumber,
        friendName: reg.friendName,
        maskedMobile,
        participantCount: reg.participantCount,
        totalFee: reg.totalFee,
        paymentStatus: reg.paymentStatus, // 'Pending' | 'Verified' | 'Rejected'
        registrationStatus: reg.registrationStatus, // 'অপেক্ষমাণ' | 'নিশ্চিত' | 'বাতিল'
        paymentMethod: reg.paymentMethod || 'ক্যাশ/ব্যাংক/বিকাশ',
        paymentDate: reg.paymentDate || null,
        cashReceiver: reg.cashReceiver || null,
        maskedTransactionId: maskedTrx,
        hasReceipt: Boolean(reg.receiptUrl),
        receiptUrl: reg.receiptUrl || null,
        familyMembersCount: Array.isArray(reg.familyMembers) ? reg.familyMembers.length : 0,
        familyMembersList: Array.isArray(reg.familyMembers) ? reg.familyMembers.map(m => ({
          name: m.name,
          relationship: m.relationship
        })) : [],
        createdAt: reg.createdAt
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'স্ট্যাটাস অনুসন্ধানে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// Helper: Calculate full years from DOB string
const calcAgeYears = (dobStr) => {
  if (!dobStr) return '';
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 0 ? String(age) : '';
};

// 3. Father Portal: Verify already-registered father by mobile or registration number
exports.verifyFatherForPortal = async (req, res) => {
  try {
    const raw = String(req.body.identifier || '').trim();
    if (!raw) {
      return res.status(400).json({
        success: false,
        message: 'আপনার নিবন্ধিত মোবাইল নম্বর অথবা রেজিস্ট্রেশন নম্বর প্রদান করুন।'
      });
    }

    const banglaMap = { '০':'0', '১':'1', '২':'2', '৩':'3', '৪':'4', '৫':'5', '৬':'6', '৭':'7', '৮':'8', '৯':'9' };
    const converted = raw.replace(/[০-৯]/g, d => banglaMap[d]).trim();
    const upper = converted.toUpperCase();
    const digitsOnly = converted.replace(/\D/g, '');
    const isMobileQuery = digitsOnly.length >= 10 && digitsOnly.length <= 11;

    const searchVariants = [upper];
    if (/^\d{4}$/.test(converted)) searchVariants.push(`AUP-2026-${converted}`);

    let reg = store.registrations.find(r => {
      const matchReg = r.registrationNumber && searchVariants.includes(r.registrationNumber.toUpperCase());
      const matchMob = isMobileQuery && r.mobile && r.mobile.replace(/\D/g, '').endsWith(digitsOnly.slice(-10));
      return matchReg || matchMob;
    });

    if (!reg && getDBStatus()) {
      const conditions = searchVariants.map(v => ({
        registrationNumber: new RegExp('^' + v.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + '$', 'i')
      }));
      if (isMobileQuery) {
        conditions.push({ mobile: new RegExp(digitsOnly.slice(-10) + '$') });
      }
      reg = await Registration.findOne({ $or: conditions }).lean();
    }

    if (!reg) {
      return res.status(404).json({
        success: false,
        message: 'এই মোবাইল নম্বর বা রেজিস্ট্রেশন নম্বরে কোনো নিবন্ধন পাওয়া যায়নি। অনুগ্রহ করে সঠিক নম্বর দিন।'
      });
    }

    const children = Array.isArray(reg.familyMembers)
      ? reg.familyMembers.filter(m => ['ছেলে', 'মেয়ে', 'সন্তান'].includes(m.relationship)).map(m => m.name)
      : [];

    return res.status(200).json({
      success: true,
      data: {
        registrationId: reg._id,
        registrationNumber: reg.registrationNumber,
        mobile: reg.mobile,
        friendName: reg.friendName || '',
        profession: reg.profession || '',
        highestDegree: reg.highestDegree || '',
        kamilSubject: reg.kamilSubject || '',
        fatherDegreeInstitution: reg.fatherDegreeInstitution || '',
        fatherDob: reg.fatherDob || '',
        fatherAge: reg.fatherAge || calcAgeYears(reg.fatherDob),
        motherName: reg.motherName || '',
        motherMobile: reg.motherMobile || '',
        motherProfession: reg.motherProfession || '',
        motherDegree: reg.motherDegree || '',
        motherKamilSubject: reg.motherKamilSubject || '',
        motherDegreeInstitution: reg.motherDegreeInstitution || '',
        motherDob: reg.motherDob || '',
        motherAge: reg.motherAge || calcAgeYears(reg.motherDob),
        villageOrWard: reg.villageOrWard || '',
        postOffice: reg.postOffice || '',
        paternalGrandfatherName: reg.paternalGrandfatherName || '',
        paternalGrandmotherName: reg.paternalGrandmotherName || '',
        maternalGrandfatherName: reg.maternalGrandfatherName || '',
        maternalGrandmotherName: reg.maternalGrandmotherName || '',
        children
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'তথ্য যাচাইয়ে সমস্যা হয়েছে: ' + error.message
    });
  }
};

// 4. Father Portal: Update family details / quiz answer key (no payment needed)
exports.updateFamilyInfoPortal = async (req, res) => {
  try {
    const {
      registrationId,
      mobile,
      friendName,
      fatherDob,
      fatherAge,
      profession,
      highestDegree,
      kamilSubject,
      fatherDegreeInstitution,
      motherName,
      motherMobile,
      motherProfession,
      motherDegree,
      motherKamilSubject,
      motherDegreeInstitution,
      motherDob,
      motherAge,
      villageOrWard,
      postOffice,
      paternalGrandfatherName,
      paternalGrandmotherName,
      maternalGrandfatherName,
      maternalGrandmotherName,
      participatingChildName
    } = req.body;

    if (!registrationId || !mobile) {
      return res.status(400).json({
        success: false,
        message: 'নিবন্ধন তথ্য অসম্পূর্ণ।'
      });
    }

    const cleanMob = String(mobile).replace(/\D/g, '');
    const computedFatherAge = calcAgeYears(fatherDob) || String(fatherAge || '').replace(/\D/g, '');
    const computedMotherAge = calcAgeYears(motherDob) || String(motherAge || '').replace(/\D/g, '');

    const updates = {
      friendName: String(friendName || '').trim(),
      fatherDob: String(fatherDob || '').trim(),
      fatherAge: computedFatherAge,
      profession: String(profession || '').trim(),
      highestDegree: String(highestDegree || '').trim(),
      kamilSubject: String(kamilSubject || '').trim(),
      fatherDegreeInstitution: String(fatherDegreeInstitution || '').trim(),
      motherName: String(motherName || '').trim(),
      motherMobile: String(motherMobile || '').replace(/\D/g, ''),
      motherProfession: String(motherProfession || '').trim(),
      motherDegree: String(motherDegree || '').trim(),
      motherKamilSubject: String(motherKamilSubject || '').trim(),
      motherDegreeInstitution: String(motherDegreeInstitution || '').trim(),
      motherDob: String(motherDob || '').trim(),
      motherAge: computedMotherAge,
      villageOrWard: String(villageOrWard || '').trim(),
      postOffice: String(postOffice || '').trim(),
      paternalGrandfatherName: String(paternalGrandfatherName || '').trim(),
      paternalGrandmotherName: String(paternalGrandmotherName || '').trim(),
      maternalGrandfatherName: String(maternalGrandfatherName || '').trim(),
      maternalGrandmotherName: String(maternalGrandmotherName || '').trim()
    };

    // Remove empty friendName/profession/highestDegree if accidentally blank so required fields aren't wiped
    if (!updates.friendName) delete updates.friendName;
    if (!updates.profession) delete updates.profession;
    if (!updates.highestDegree) delete updates.highestDegree;

    let updatedDoc = null;
    if (getDBStatus()) {
      const reg = await Registration.findById(registrationId).lean();
      if (!reg) {
        return res.status(404).json({ success: false, message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' });
      }
      if (!String(reg.mobile || '').replace(/\D/g, '').endsWith(cleanMob.slice(-10))) {
        return res.status(403).json({ success: false, message: 'মোবাইল নম্বর মেলেনি।' });
      }

      const updateQuery = { $set: updates };

      // Ensure participating child is listed in familyMembers if provided
      const childTrim = String(participatingChildName || '').trim();
      if (childTrim) {
        const exists = (reg.familyMembers || []).some(m =>
          m.name.toLowerCase() === childTrim.toLowerCase() &&
          ['ছেলে', 'মেয়ে', 'সন্তান'].includes(m.relationship)
        );
        if (!exists) {
          updateQuery.$push = {
            familyMembers: {
              name: childTrim,
              age: 10,
              gender: 'পুরুষ',
              relationship: 'ছেলে'
            }
          };
        }
      }

      updatedDoc = await Registration.findByIdAndUpdate(
        registrationId,
        updateQuery,
        { new: true }
      ).lean();
    }

    // Also update in-memory store if present
    const storeIdx = store.registrations.findIndex(r => String(r._id) === String(registrationId));
    if (storeIdx !== -1) {
      Object.assign(store.registrations[storeIdx], updates);
    }

    return res.status(200).json({
      success: true,
      message: 'পারিবারিক তথ্য ও সন্তানের কুইজের উত্তরপত্র সফলভাবে সংরক্ষিত হয়েছে!',
      data: {
        registrationNumber: updatedDoc?.registrationNumber || '',
        friendName: updates.friendName || updatedDoc?.friendName
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'তথ্য সংরক্ষণে সমস্যা হয়েছে: ' + error.message
    });
  }
};
