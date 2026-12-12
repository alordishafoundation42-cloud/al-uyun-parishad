import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import {
  Search,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  BookOpen,
  Save
} from 'lucide-react';

export default function FatherFamilyPortal() {
  const [step, setStep] = useState('verify'); // 'verify' | 'form' | 'saved'
  const [identifier, setIdentifier] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [errors, setErrors] = useState({});

  const [regInfo, setRegInfo] = useState({
    registrationId: '',
    registrationNumber: '',
    mobile: '',
    children: []
  });

  const [formData, setFormData] = useState({
    friendName: '',
    motherName: '',
    motherMobile: '',
    highestDegree: '',
    fatherDegreeInstitution: '',
    motherDegree: '',
    motherDegreeInstitution: '',
    villageOrWard: '',
    postOffice: '',
    paternalGrandfatherName: '',
    paternalGrandmotherName: '',
    maternalGrandmotherName: '',
    maternalGrandfatherName: '',
    profession: '',
    motherProfession: '',
    fatherDob: '',
    motherDob: '',
    participatingChildName: ''
  });

  const toBangla = (num) => {
    if (num === null || num === undefined) return '';
    const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, (w) => digits[+w]);
  };

  const toEnglishDigits = (str) => {
    if (!str && str !== 0) return '';
    const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(str).replace(/[০-৯]/g, (w) => banglaDigits.indexOf(w));
  };

  const calculateAgeYears = (dobStr) => {
    if (!dobStr) return '';
    const dob = new Date(dobStr);
    if (isNaN(dob.getTime())) return '';
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age >= 0 ? String(age) : '';
  };

  const hasBengaliChars = (str) => /[\u0980-\u09FF]/.test(str || '');

  const handleVerify = async (e) => {
    e.preventDefault();
    setVerifyError('');
    if (!identifier.trim()) return;

    setVerifying(true);
    try {
      const res = await api.post('/registrations/verify-father', { identifier: identifier.trim() });
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setRegInfo({
          registrationId: d.registrationId,
          registrationNumber: d.registrationNumber,
          mobile: d.mobile,
          children: d.children || []
        });
        setFormData({
          friendName: d.friendName || '',
          motherName: d.motherName || '',
          motherMobile: d.motherMobile || '',
          highestDegree: d.highestDegree || '',
          fatherDegreeInstitution: d.fatherDegreeInstitution || '',
          motherDegree: d.motherDegree || '',
          motherDegreeInstitution: d.motherDegreeInstitution || '',
          villageOrWard: d.villageOrWard || '',
          postOffice: d.postOffice || '',
          paternalGrandfatherName: d.paternalGrandfatherName || '',
          paternalGrandmotherName: d.paternalGrandmotherName || '',
          maternalGrandmotherName: d.maternalGrandmotherName || '',
          maternalGrandfatherName: d.maternalGrandfatherName || '',
          profession: d.profession || '',
          motherProfession: d.motherProfession || '',
          fatherDob: d.fatherDob || '',
          motherDob: d.motherDob || '',
          participatingChildName: (d.children && d.children[0]) ? d.children[0] : ''
        });
        setStep('form');
      } else {
        setVerifyError(res.data?.message || 'নিবন্ধন খুঁজে পাওয়া যায়নি।');
      }
    } catch (err) {
      setVerifyError(err.message || 'তথ্য যাচাই করা যায়নি।');
    } finally {
      setVerifying(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const normalizeBdMobile = (val) => {
    let digits = toEnglishDigits(val).replace(/\D/g, '');
    if (digits.startsWith('880') && digits.length === 13) {
      digits = '0' + digits.slice(3);
    }
    return digits;
  };

  const validate = () => {
    const errs = {};
    if (!formData.friendName.trim()) errs.friendName = 'বাবার সার্টিফিকেট অনুযায়ী নাম ইংরেজিতে লিখুন';
    if (!formData.motherName.trim()) errs.motherName = 'মায়ের সার্টিফিকেট অনুযায়ী নাম ইংরেজিতে লিখুন';
    if (!/^01[3-9]\d{8}$/.test(normalizeBdMobile(formData.motherMobile))) {
      errs.motherMobile = 'মায়ের সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 018XXXXXXXX)';
    }
    if (!formData.highestDegree.trim()) errs.highestDegree = 'বাবার সর্বোচ্চ ডিগ্রির নাম ইংরেজিতে লিখুন';
    if (!formData.fatherDegreeInstitution.trim()) errs.fatherDegreeInstitution = 'বাবার ডিগ্রির প্রতিষ্ঠান ইংরেজিতে লিখুন';
    if (!formData.motherDegree.trim()) errs.motherDegree = 'মায়ের সর্বোচ্চ ডিগ্রির নাম ইংরেজিতে লিখুন';
    if (!formData.motherDegreeInstitution.trim()) errs.motherDegreeInstitution = 'মায়ের ডিগ্রির প্রতিষ্ঠান ইংরেজিতে লিখুন';
    if (!formData.villageOrWard.trim()) errs.villageOrWard = 'গ্রাম / ওয়ার্ডের নাম ইংরেজিতে লিখুন';
    if (!formData.postOffice.trim()) errs.postOffice = 'পোস্ট অফিসের নাম ও নম্বর ইংরেজিতে লিখুন';
    if (!formData.paternalGrandfatherName.trim()) errs.paternalGrandfatherName = 'দাদার নাম ইংরেজিতে লিখুন';
    if (!formData.paternalGrandmotherName.trim()) errs.paternalGrandmotherName = 'দাদির নাম ইংরেজিতে লিখুন';
    if (!formData.maternalGrandmotherName.trim()) errs.maternalGrandmotherName = 'নানির নাম ইংরেজিতে লিখুন';
    if (!formData.maternalGrandfatherName.trim()) errs.maternalGrandfatherName = 'নানার নাম ইংরেজিতে লিখুন';
    if (!formData.profession.trim()) errs.profession = 'বাবার বর্তমান পেশা ইংরেজিতে লিখুন';
    if (!formData.motherProfession.trim()) errs.motherProfession = 'মায়ের বর্তমান পেশা ইংরেজিতে লিখুন';
    if (!formData.fatherDob || !calculateAgeYears(formData.fatherDob)) errs.fatherDob = 'বাবার জন্মতারিখ নির্বাচন করুন';
    if (!formData.motherDob || !calculateAgeYears(formData.motherDob)) errs.motherDob = 'মায়ের জন্মতারিখ নির্বাচন করুন';

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError('');
    if (!validate()) {
      window.scrollTo({ top: 200, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        registrationId: regInfo.registrationId,
        mobile: regInfo.mobile,
        ...formData,
        motherMobile: normalizeBdMobile(formData.motherMobile),
        fatherAge: calculateAgeYears(formData.fatherDob),
        motherAge: calculateAgeYears(formData.motherDob)
      };

      const res = await api.put('/registrations/family-info', payload);
      if (res.data?.success) {
        setStep('saved');
      } else {
        setSaveError(res.data?.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
      }
    } catch (err) {
      setSaveError(err.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const renderEnglishWarning = (val) => {
    if (!hasBengaliChars(val)) return null;
    return (
      <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
        দয়া করে উত্তরটি ইংরেজিতে (English) লিখুন, যাতে সন্তানের কুইজ নির্ভুলভাবে যাচাই হয়।
      </p>
    );
  };

  return (
    <div className="py-12 lg:py-16 bg-slate-50 min-h-[75vh]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-block text-gold-600 font-serif text-lg tracking-wider">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-emerald-950">
            পারিবারিক তথ্য ও কুইজ উত্তরপত্র পোর্টাল
          </h1>
          <p className="text-slate-600 text-sm sm:text-base max-w-xl mx-auto">
            ইতিমধ্যে নিবন্ধিত বন্ধুদের (বাবাদের) জন্য নির্ধারিত পোর্টাল। এখানে কোনো পেমেন্টের প্রয়োজন নেই — শুধু সন্তানের কুইজ মূল্যায়নের জন্য নিচের তথ্যগুলো ইংরেজিতে নির্ভুলভাবে পূরণ করুন।
          </p>
        </div>

        {/* STEP 1: VERIFY FATHER */}
        {step === 'verify' && (
          <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-emerald-100 space-y-6">
            <div className="p-4 bg-emerald-950 text-white rounded-2xl border border-gold-500/40 text-xs sm:text-sm space-y-1.5">
              <div className="font-bold text-gold-400 flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4" />
                <span>কীভাবে তথ্য জমা দেবেন?</span>
              </div>
              <p className="text-emerald-100">
                আগে যে মোবাইল নম্বর (অথবা রেজিস্ট্রেশন নম্বর) দিয়ে নিবন্ধন করেছিলেন তা দিয়ে প্রবেশ করুন এবং নিচের প্রশ্নগুলোর সঠিক উত্তর <strong>ইংরেজিতে</strong> দিয়ে সংরক্ষণ করুন।
              </p>
            </div>

            {verifyError && (
              <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-r-2xl text-red-800 text-sm flex items-start space-x-2">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{verifyError}</span>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-800">
                  বাবার নিবন্ধিত মোবাইল নম্বর অথবা রেজিস্ট্রেশন নম্বর *
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="যেমন: 01819173608 অথবা AUP-2026-1001"
                  className="input input-bordered w-full font-mono text-base bg-slate-50 focus:bg-white"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="btn btn-primary bg-emerald-800 hover:bg-emerald-900 text-white font-bold w-full py-3 h-auto"
              >
                {verifying ? (
                  <span className="loading loading-spinner loading-sm"></span>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-1.5" /> তথ্য খুঁজুন ও ফরম খুলুন
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* STEP 2: 17 FAMILY QUESTIONS FORM */}
        {step === 'form' && (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Verified Banner */}
            <div className="bg-emerald-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-gold-500/40">
              <div className="flex items-center space-x-3">
                <UserCheck className="w-7 h-7 text-gold-400 shrink-0" />
                <div>
                  <div className="text-xs text-emerald-200">যাচাইকৃত নিবন্ধন</div>
                  <div className="font-bold text-base">
                    {formData.friendName || 'সম্মানিত বন্ধু'}{' '}
                    <span className="font-mono text-gold-300 text-xs ml-1">({regInfo.registrationNumber})</span>
                  </div>
                </div>
              </div>
              <span className="badge bg-amber-400 text-emerald-950 font-bold text-xs py-3 px-3 border-none">
                সব উত্তর ইংরেজিতে (English) লিখুন
              </span>
            </div>

            {saveError && (
              <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-r-2xl text-red-800 text-sm flex items-start space-x-2">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-100 space-y-5">
              <h2 className="text-lg font-bold text-emerald-950 border-b pb-3 flex items-center space-x-2">
                <BookOpen className="w-5 h-5 text-gold-600" />
                <span>সন্তানদের কুইজের জন্য বাবার প্রদত্ত সঠিক উত্তরসমূহ (১–১৭)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* 1 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১. বাবার সার্টিফিকেট অনুযায়ী নাম (ইংরেজিতে) *</label>
                  <input type="text" name="friendName" value={formData.friendName} onChange={handleChange} placeholder="e.g. Mohammad Abdur Rahman" className={`input input-bordered input-sm w-full ${errors.friendName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.friendName)}
                  {errors.friendName && <p className="text-[11px] text-red-500">{errors.friendName}</p>}
                </div>

                {/* 2 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">২. মায়ের সার্টিফিকেট অনুযায়ী নাম (ইংরেজিতে) *</label>
                  <input type="text" name="motherName" value={formData.motherName} onChange={handleChange} placeholder="e.g. Fatema Begum" className={`input input-bordered input-sm w-full ${errors.motherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherName)}
                  {errors.motherName && <p className="text-[11px] text-red-500">{errors.motherName}</p>}
                </div>

                {/* 3 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৩. মায়ের মোবাইল নম্বর *</label>
                  <input type="text" name="motherMobile" value={formData.motherMobile} onChange={handleChange} placeholder="018XXXXXXXX" className={`input input-bordered input-sm w-full font-mono ${errors.motherMobile ? 'input-error' : ''}`} />
                  {errors.motherMobile && <p className="text-[11px] text-red-500">{errors.motherMobile}</p>}
                </div>

                {/* 4 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৪. বাবার সর্বোচ্চ ডিগ্রির নাম (ইংরেজিতে) *</label>
                  <input type="text" name="highestDegree" value={formData.highestDegree} onChange={handleChange} placeholder="e.g. Kamil / Masters / Honours" className={`input input-bordered input-sm w-full ${errors.highestDegree ? 'input-error' : ''}`} />
                  {errors.highestDegree && <p className="text-[11px] text-red-500">{errors.highestDegree}</p>}
                </div>

                {/* 5 */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-800">৫. বাবা সর্বোচ্চ ডিগ্রি কোন প্রতিষ্ঠান থেকে অর্জন করেছেন (ইংরেজিতে) *</label>
                  <input type="text" name="fatherDegreeInstitution" value={formData.fatherDegreeInstitution} onChange={handleChange} placeholder="e.g. University of Chittagong" className={`input input-bordered input-sm w-full ${errors.fatherDegreeInstitution ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.fatherDegreeInstitution)}
                  {errors.fatherDegreeInstitution && <p className="text-[11px] text-red-500">{errors.fatherDegreeInstitution}</p>}
                </div>

                {/* 6 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৬. মায়ের সর্বোচ্চ ডিগ্রির নাম (ইংরেজিতে) *</label>
                  <input type="text" name="motherDegree" value={formData.motherDegree} onChange={handleChange} placeholder="e.g. Kamil / Masters / Honours / HSC" className={`input input-bordered input-sm w-full ${errors.motherDegree ? 'input-error' : ''}`} />
                  {errors.motherDegree && <p className="text-[11px] text-red-500">{errors.motherDegree}</p>}
                </div>

                {/* 7 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৭. মা সর্বোচ্চ ডিগ্রি কোন প্রতিষ্ঠান থেকে অর্জন করেছেন (ইংরেজিতে) *</label>
                  <input type="text" name="motherDegreeInstitution" value={formData.motherDegreeInstitution} onChange={handleChange} placeholder="e.g. Chittagong College" className={`input input-bordered input-sm w-full ${errors.motherDegreeInstitution ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherDegreeInstitution)}
                  {errors.motherDegreeInstitution && <p className="text-[11px] text-red-500">{errors.motherDegreeInstitution}</p>}
                </div>

                {/* 8 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৮. গ্রামের / ওয়ার্ডের নাম (ইংরেজিতে বিশুদ্ধ বানানসহ) *</label>
                  <input type="text" name="villageOrWard" value={formData.villageOrWard} onChange={handleChange} placeholder="e.g. Chandgaon / Ward 04" className={`input input-bordered input-sm w-full ${errors.villageOrWard ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.villageOrWard)}
                  {errors.villageOrWard && <p className="text-[11px] text-red-500">{errors.villageOrWard}</p>}
                </div>

                {/* 9 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৯. গ্রামের পোস্ট অফিসের নাম ও নম্বর (ইংরেজিতে) *</label>
                  <input type="text" name="postOffice" value={formData.postOffice} onChange={handleChange} placeholder="e.g. Chandgaon 4212" className={`input input-bordered input-sm w-full ${errors.postOffice ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.postOffice)}
                  {errors.postOffice && <p className="text-[11px] text-red-500">{errors.postOffice}</p>}
                </div>

                {/* 10 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১০. দাদার নাম (ইংরেজিতে) *</label>
                  <input type="text" name="paternalGrandfatherName" value={formData.paternalGrandfatherName} onChange={handleChange} placeholder="e.g. Haji Abdul Karim" className={`input input-bordered input-sm w-full ${errors.paternalGrandfatherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.paternalGrandfatherName)}
                  {errors.paternalGrandfatherName && <p className="text-[11px] text-red-500">{errors.paternalGrandfatherName}</p>}
                </div>

                {/* 11 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১১. দাদির নাম (ইংরেজিতে) *</label>
                  <input type="text" name="paternalGrandmotherName" value={formData.paternalGrandmotherName} onChange={handleChange} placeholder="e.g. Amena Khatun" className={`input input-bordered input-sm w-full ${errors.paternalGrandmotherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.paternalGrandmotherName)}
                  {errors.paternalGrandmotherName && <p className="text-[11px] text-red-500">{errors.paternalGrandmotherName}</p>}
                </div>

                {/* 12 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১২. নানির নাম (ইংরেজিতে) *</label>
                  <input type="text" name="maternalGrandmotherName" value={formData.maternalGrandmotherName} onChange={handleChange} placeholder="e.g. Halima Begum" className={`input input-bordered input-sm w-full ${errors.maternalGrandmotherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.maternalGrandmotherName)}
                  {errors.maternalGrandmotherName && <p className="text-[11px] text-red-500">{errors.maternalGrandmotherName}</p>}
                </div>

                {/* 13 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৩. নানার নাম (ইংরেজিতে) *</label>
                  <input type="text" name="maternalGrandfatherName" value={formData.maternalGrandfatherName} onChange={handleChange} placeholder="e.g. Mohammad Ismail" className={`input input-bordered input-sm w-full ${errors.maternalGrandfatherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.maternalGrandfatherName)}
                  {errors.maternalGrandfatherName && <p className="text-[11px] text-red-500">{errors.maternalGrandfatherName}</p>}
                </div>

                {/* 14 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৪. বাবার বর্তমান পেশা (ইংরেজিতে) *</label>
                  <input type="text" name="profession" value={formData.profession} onChange={handleChange} placeholder="e.g. Teacher / Business" className={`input input-bordered input-sm w-full ${errors.profession ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.profession)}
                  {errors.profession && <p className="text-[11px] text-red-500">{errors.profession}</p>}
                </div>

                {/* 15 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৫. মায়ের বর্তমান পেশা (ইংরেজিতে) *</label>
                  <input type="text" name="motherProfession" value={formData.motherProfession} onChange={handleChange} placeholder="e.g. Housewife / Teacher" className={`input input-bordered input-sm w-full ${errors.motherProfession ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherProfession)}
                  {errors.motherProfession && <p className="text-[11px] text-red-500">{errors.motherProfession}</p>}
                </div>

                {/* 16 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৬. সনদ অনুসারে বাবার জন্মতারিখ *</label>
                  <input type="date" name="fatherDob" value={formData.fatherDob} max={new Date().toISOString().split('T')[0]} onChange={handleChange} className={`input input-bordered input-sm w-full font-mono ${errors.fatherDob ? 'input-error' : ''}`} />
                  {formData.fatherDob && calculateAgeYears(formData.fatherDob) && (
                    <span className="text-[11px] font-semibold text-emerald-700 block">
                      হিসাবকৃত বয়স: {toBangla(calculateAgeYears(formData.fatherDob))} বছর ({calculateAgeYears(formData.fatherDob)} years)
                    </span>
                  )}
                  {errors.fatherDob && <p className="text-[11px] text-red-500">{errors.fatherDob}</p>}
                </div>

                {/* 17 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৭. সনদ অনুসারে মায়ের জন্মতারিখ *</label>
                  <input type="date" name="motherDob" value={formData.motherDob} max={new Date().toISOString().split('T')[0]} onChange={handleChange} className={`input input-bordered input-sm w-full font-mono ${errors.motherDob ? 'input-error' : ''}`} />
                  {formData.motherDob && calculateAgeYears(formData.motherDob) && (
                    <span className="text-[11px] font-semibold text-emerald-700 block">
                      হিসাবকৃত বয়স: {toBangla(calculateAgeYears(formData.motherDob))} বছর ({calculateAgeYears(formData.motherDob)} years)
                    </span>
                  )}
                  {errors.motherDob && <p className="text-[11px] text-red-500">{errors.motherDob}</p>}
                </div>

                {/* Participating Child Name (for smooth quiz login) */}
                <div className="sm:col-span-2 pt-3 border-t border-slate-100 space-y-1">
                  <label className="text-xs font-bold text-emerald-900">
                    কুইজে অংশগ্রহণকারী সন্তানের নাম (নিশ্চিত করুন — একটি পরিবার থেকে ১ জন)
                  </label>
                  <input
                    type="text"
                    name="participatingChildName"
                    value={formData.participatingChildName}
                    onChange={handleChange}
                    placeholder="যে সন্তান কুইজে অংশ নেবে তার নাম"
                    className="input input-bordered input-sm w-full bg-emerald-50/40"
                  />
                  <span className="text-[11px] text-slate-500">
                    * কুইজে প্রবেশের সময় বাবার মোবাইল নম্বর ও সন্তানের এই নামটি দিতে হবে।
                  </span>
                </div>
              </div>

              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-1">
                <div className="font-bold">বাকি ৩টি সাধারণ প্রশ্ন (১৮–২০) কমিটির পক্ষ থেকে নির্ধারিত আছে:</div>
                <ul className="list-disc list-inside text-amber-800 space-y-0.5">
                  <li>“মায়ের পায়ের নিচে সন্তানের বেহেশত” — এটি কার উক্তি?</li>
                  <li>মা-বাবার অবাধ্য হওয়া কোন প্রকারের গুনাহ?</li>
                  <li>ভাই-বোনের সুসম্পর্ক দেখলে কে সবচেয়ে বেশি খুশি হন?</li>
                </ul>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary bg-emerald-800 hover:bg-emerald-900 text-white font-bold w-full py-3 h-auto text-base shadow-md"
              >
                {saving ? (
                  <span className="loading loading-spinner loading-sm"></span>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" /> সব তথ্য সংরক্ষণ করুন
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: SAVED */}
        {step === 'saved' && (
          <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-sm border border-emerald-100 text-center space-y-5">
            <div className="w-20 h-20 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-11 h-11" />
            </div>
            <h2 className="text-2xl font-extrabold text-emerald-950">
              আলহামদুলিল্লাহ! তথ্য সফলভাবে সংরক্ষিত হয়েছে
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              আপনার প্রদত্ত তথ্যের ভিত্তিতে আপনার সন্তানের কুইজ প্রতিযোগিতা স্বয়ংক্রিয়ভাবে মূল্যায়ন করা হবে।
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link to="/quiz" className="btn bg-gold-600 hover:bg-gold-700 text-emerald-950 font-bold">
                সন্তানদের কুইজ পাতায় যান <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="btn btn-outline border-emerald-800 text-emerald-800"
              >
                তথ্য পুনরায় দেখুন / সংশোধন করুন
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
