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

const BENGALI_TO_ENGLISH_DEGREE = {
  'দাখিল': 'Dakhil',
  'আলিম': 'Alim',
  'ফাজিল': 'Fazil',
  'কামিল': 'Kamil',
  'স্নাতক': 'Honours',
  'স্নাতকোত্তর': 'Masters',
  'এমফিল': 'MPhil',
  'পিএইচডি': 'PhD',
  'অন্যান্য': 'Other'
};

const BENGALI_TO_ENGLISH_KAMIL = {
  'হাদিস': 'Hadith',
  'তাফসির': 'Tafsir',
  'ফিকহ': 'Fiqh',
  'আদব': 'Adab'
};

const toEnglishDegree = (val) => BENGALI_TO_ENGLISH_DEGREE[String(val || '').trim()] || val || '';
const toEnglishKamil = (val) => BENGALI_TO_ENGLISH_KAMIL[String(val || '').trim()] || val || '';
const isKamilDegree = (val) => {
  const v = String(val || '').toLowerCase().trim();
  return v.includes('kamil') || v.includes('কামিল');
};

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
    kamilSubject: '',
    fatherDegreeInstitution: '',
    motherDegree: '',
    motherKamilSubject: '',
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

  const normalizeBdMobile = (val) => {
    let digits = toEnglishDigits(val).replace(/\D/g, '');
    if (digits.startsWith('880') && digits.length === 13) {
      digits = '0' + digits.slice(3);
    }
    return digits;
  };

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
          highestDegree: toEnglishDegree(d.highestDegree),
          kamilSubject: toEnglishKamil(d.kamilSubject),
          fatherDegreeInstitution: d.fatherDegreeInstitution || '',
          motherDegree: toEnglishDegree(d.motherDegree),
          motherKamilSubject: toEnglishKamil(d.motherKamilSubject),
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

  const validate = () => {
    const errs = {};
    const checkEng = (field, label) => {
      if (!formData[field].trim()) {
        errs[field] = `${label} ইংরেজিতে লিখুন`;
      } else if (hasBengaliChars(formData[field])) {
        errs[field] = `দয়া করে শুধু ইংরেজিতে (English) লিখুন`;
      }
    };

    checkEng('friendName', 'নিজের সার্টিফিকেট অনুযায়ী নাম');
    checkEng('motherName', 'স্ত্রীর সার্টিফিকেট অনুযায়ী নাম');
    if (!/^01[3-9]\d{8}$/.test(normalizeBdMobile(formData.motherMobile))) {
      errs.motherMobile = 'স্ত্রীর সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 018XXXXXXXX)';
    }
    checkEng('highestDegree', 'নিজের সর্বোচ্চ ডিগ্রির নাম');
    if (isKamilDegree(formData.highestDegree)) {
      checkEng('kamilSubject', 'কামিলের বিষয়');
    }
    checkEng('fatherDegreeInstitution', 'নিজের ডিগ্রির প্রতিষ্ঠান');
    checkEng('motherDegree', 'স্ত্রীর সর্বোচ্চ ডিগ্রির নাম');
    if (isKamilDegree(formData.motherDegree)) {
      checkEng('motherKamilSubject', 'স্ত্রীর কামিলের বিষয়');
    }
    checkEng('motherDegreeInstitution', 'স্ত্রীর ডিগ্রির প্রতিষ্ঠান');
    checkEng('villageOrWard', 'গ্রাম / ওয়ার্ডের নাম');
    checkEng('postOffice', 'পোস্ট অফিসের নাম ও নম্বর');
    checkEng('paternalGrandfatherName', 'বাবার নাম');
    checkEng('paternalGrandmotherName', 'মায়ের নাম');
    checkEng('maternalGrandmotherName', 'শাশুড়ির নাম');
    checkEng('maternalGrandfatherName', 'শ্বশুরের নাম');
    checkEng('profession', 'নিজের বর্তমান পেশা');
    checkEng('motherProfession', 'স্ত্রীর বর্তমান পেশা');
    if (!formData.fatherDob || !calculateAgeYears(formData.fatherDob)) errs.fatherDob = 'নিজের জন্মতারিখ নির্বাচন করুন';
    if (!formData.motherDob || !calculateAgeYears(formData.motherDob)) errs.motherDob = 'স্ত্রীর জন্মতারিখ নির্বাচন করুন';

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
        kamilSubject: isKamilDegree(formData.highestDegree) ? formData.kamilSubject.trim() : '',
        motherKamilSubject: isKamilDegree(formData.motherDegree) ? formData.motherKamilSubject.trim() : '',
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
      <p className="text-[11px] text-red-600 font-semibold mt-0.5">
        বাংলা অক্ষর ব্যবহার করবেন না — সম্পূর্ণ তথ্য ইংরেজিতে (English) লিখুন।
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
            ইতিমধ্যে নিবন্ধিত বন্ধুদের জন্য নির্ধারিত পোর্টাল। এখানে কোনো পেমেন্টের প্রয়োজন নেই — শুধু সন্তানের কুইজ মূল্যায়নের জন্য নিচের তথ্যগুলো <strong>ইংরেজিতে (English)</strong> নির্ভুলভাবে পূরণ করুন।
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
                আগে যে মোবাইল নম্বর (অথবা রেজিস্ট্রেশন নম্বর) দিয়ে নিবন্ধন করেছিলেন তা দিয়ে প্রবেশ করুন এবং নিচের তথ্যগুলো <strong>ইংরেজিতে (English)</strong> পূরণ করে সংরক্ষণ করুন।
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
                  নিজের নিবন্ধিত মোবাইল নম্বর অথবা রেজিস্ট্রেশন নম্বর *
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

        {/* STEP 2: 17 FAMILY FIELDS FROM FATHER'S PERSPECTIVE (ALL ENGLISH) */}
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
                <span>নিজের ও পারিবারিক তথ্য (সন্তানদের কুইজের উত্তর হিসেবে ইংরেজিতে পূরণ করুন)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* 1 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১. নিজের সার্টিফিকেট অনুযায়ী পূর্ণ নাম (English) *</label>
                  <input type="text" name="friendName" lang="en" value={formData.friendName} onChange={handleChange} placeholder="e.g. Mohammad Abdur Rahman" className={`input input-bordered input-sm w-full ${errors.friendName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.friendName)}
                  {errors.friendName && <p className="text-[11px] text-red-500">{errors.friendName}</p>}
                </div>

                {/* 2 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">২. স্ত্রীর সার্টিফিকেট অনুযায়ী পূর্ণ নাম (English) *</label>
                  <input type="text" name="motherName" lang="en" value={formData.motherName} onChange={handleChange} placeholder="e.g. Fatema Begum" className={`input input-bordered input-sm w-full ${errors.motherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherName)}
                  {errors.motherName && <p className="text-[11px] text-red-500">{errors.motherName}</p>}
                </div>

                {/* 3 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৩. স্ত্রীর মোবাইল নম্বর *</label>
                  <input type="text" name="motherMobile" value={formData.motherMobile} onChange={handleChange} placeholder="018XXXXXXXX" className={`input input-bordered input-sm w-full font-mono ${errors.motherMobile ? 'input-error' : ''}`} />
                  {errors.motherMobile && <p className="text-[11px] text-red-500">{errors.motherMobile}</p>}
                </div>

                {/* 4 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৪. নিজের সর্বোচ্চ ডিগ্রির নাম (English) *</label>
                  <input type="text" name="highestDegree" lang="en" value={formData.highestDegree} onChange={handleChange} placeholder="e.g. Kamil / Masters / Honours" className={`input input-bordered input-sm w-full ${errors.highestDegree ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.highestDegree)}
                  {errors.highestDegree && <p className="text-[11px] text-red-500">{errors.highestDegree}</p>}
                </div>

                {/* 4b: Conditional Kamil Subject for Father */}
                {isKamilDegree(formData.highestDegree) && (
                  <div className="sm:col-span-2 space-y-1 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                    <label className="text-xs font-bold text-emerald-900">নিজের কামিলের বিষয় (English) *</label>
                    <input type="text" name="kamilSubject" lang="en" value={formData.kamilSubject} onChange={handleChange} placeholder="e.g. Hadith / Tafsir / Fiqh / Adab" className={`input input-bordered input-sm w-full bg-white ${errors.kamilSubject ? 'input-error' : ''}`} />
                    {renderEnglishWarning(formData.kamilSubject)}
                    {errors.kamilSubject && <p className="text-[11px] text-red-500">{errors.kamilSubject}</p>}
                  </div>
                )}

                {/* 5 */}
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-800">৫. নিজের সর্বোচ্চ ডিগ্রি কোন প্রতিষ্ঠান থেকে অর্জন করেছেন (English) *</label>
                  <input type="text" name="fatherDegreeInstitution" lang="en" value={formData.fatherDegreeInstitution} onChange={handleChange} placeholder="e.g. University of Chittagong / Jamea Ahmadia Sunnia Alia" className={`input input-bordered input-sm w-full ${errors.fatherDegreeInstitution ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.fatherDegreeInstitution)}
                  {errors.fatherDegreeInstitution && <p className="text-[11px] text-red-500">{errors.fatherDegreeInstitution}</p>}
                </div>

                {/* 6 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৬. স্ত্রীর সর্বোচ্চ ডিগ্রির নাম (English) *</label>
                  <input type="text" name="motherDegree" lang="en" value={formData.motherDegree} onChange={handleChange} placeholder="e.g. Kamil / Masters / Honours / HSC" className={`input input-bordered input-sm w-full ${errors.motherDegree ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherDegree)}
                  {errors.motherDegree && <p className="text-[11px] text-red-500">{errors.motherDegree}</p>}
                </div>

                {/* 6b: Conditional Kamil Subject for Mother */}
                {isKamilDegree(formData.motherDegree) && (
                  <div className="space-y-1 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                    <label className="text-xs font-bold text-emerald-900">স্ত্রীর কামিলের বিষয় (English) *</label>
                    <input type="text" name="motherKamilSubject" lang="en" value={formData.motherKamilSubject} onChange={handleChange} placeholder="e.g. Hadith / Tafsir / Fiqh / Adab" className={`input input-bordered input-sm w-full bg-white ${errors.motherKamilSubject ? 'input-error' : ''}`} />
                    {renderEnglishWarning(formData.motherKamilSubject)}
                    {errors.motherKamilSubject && <p className="text-[11px] text-red-500">{errors.motherKamilSubject}</p>}
                  </div>
                )}

                {/* 7 */}
                <div className={isKamilDegree(formData.motherDegree) ? 'sm:col-span-2 space-y-1' : 'space-y-1'}>
                  <label className="text-xs font-bold text-slate-800">৭. স্ত্রীর সর্বোচ্চ ডিগ্রি কোন প্রতিষ্ঠান থেকে অর্জন করেছেন (English) *</label>
                  <input type="text" name="motherDegreeInstitution" lang="en" value={formData.motherDegreeInstitution} onChange={handleChange} placeholder="e.g. Chittagong College" className={`input input-bordered input-sm w-full ${errors.motherDegreeInstitution ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherDegreeInstitution)}
                  {errors.motherDegreeInstitution && <p className="text-[11px] text-red-500">{errors.motherDegreeInstitution}</p>}
                </div>

                {/* 8 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৮. গ্রামের / ওয়ার্ডের নাম (English শুদ্ধ বানানসহ) *</label>
                  <input type="text" name="villageOrWard" lang="en" value={formData.villageOrWard} onChange={handleChange} placeholder="e.g. Chandgaon / Ward 04" className={`input input-bordered input-sm w-full ${errors.villageOrWard ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.villageOrWard)}
                  {errors.villageOrWard && <p className="text-[11px] text-red-500">{errors.villageOrWard}</p>}
                </div>

                {/* 9 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">৯. গ্রামের পোস্ট অফিসের নাম ও কোড নম্বর (English) *</label>
                  <input type="text" name="postOffice" lang="en" value={formData.postOffice} onChange={handleChange} placeholder="e.g. Chandgaon 4212" className={`input input-bordered input-sm w-full ${errors.postOffice ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.postOffice)}
                  {errors.postOffice && <p className="text-[11px] text-red-500">{errors.postOffice}</p>}
                </div>

                {/* 10 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১০. বাবার নাম (English) *</label>
                  <input type="text" name="paternalGrandfatherName" lang="en" value={formData.paternalGrandfatherName} onChange={handleChange} placeholder="e.g. Haji Abdul Karim" className={`input input-bordered input-sm w-full ${errors.paternalGrandfatherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.paternalGrandfatherName)}
                  {errors.paternalGrandfatherName && <p className="text-[11px] text-red-500">{errors.paternalGrandfatherName}</p>}
                </div>

                {/* 11 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১১. মায়ের নাম (English) *</label>
                  <input type="text" name="paternalGrandmotherName" lang="en" value={formData.paternalGrandmotherName} onChange={handleChange} placeholder="e.g. Amena Khatun" className={`input input-bordered input-sm w-full ${errors.paternalGrandmotherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.paternalGrandmotherName)}
                  {errors.paternalGrandmotherName && <p className="text-[11px] text-red-500">{errors.paternalGrandmotherName}</p>}
                </div>

                {/* 12 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১২. শাশুড়ির নাম (English) *</label>
                  <input type="text" name="maternalGrandmotherName" lang="en" value={formData.maternalGrandmotherName} onChange={handleChange} placeholder="e.g. Halima Begum" className={`input input-bordered input-sm w-full ${errors.maternalGrandmotherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.maternalGrandmotherName)}
                  {errors.maternalGrandmotherName && <p className="text-[11px] text-red-500">{errors.maternalGrandmotherName}</p>}
                </div>

                {/* 13 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৩. শ্বশুরের নাম (English) *</label>
                  <input type="text" name="maternalGrandfatherName" lang="en" value={formData.maternalGrandfatherName} onChange={handleChange} placeholder="e.g. Mohammad Ismail" className={`input input-bordered input-sm w-full ${errors.maternalGrandfatherName ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.maternalGrandfatherName)}
                  {errors.maternalGrandfatherName && <p className="text-[11px] text-red-500">{errors.maternalGrandfatherName}</p>}
                </div>

                {/* 14 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৪. নিজের বর্তমান পেশা (English) *</label>
                  <input type="text" name="profession" lang="en" value={formData.profession} onChange={handleChange} placeholder="e.g. Teacher / Business" className={`input input-bordered input-sm w-full ${errors.profession ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.profession)}
                  {errors.profession && <p className="text-[11px] text-red-500">{errors.profession}</p>}
                </div>

                {/* 15 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৫. স্ত্রীর বর্তমান পেশা (English) *</label>
                  <input type="text" name="motherProfession" lang="en" value={formData.motherProfession} onChange={handleChange} placeholder="e.g. Housewife / Teacher" className={`input input-bordered input-sm w-full ${errors.motherProfession ? 'input-error' : ''}`} />
                  {renderEnglishWarning(formData.motherProfession)}
                  {errors.motherProfession && <p className="text-[11px] text-red-500">{errors.motherProfession}</p>}
                </div>

                {/* 16 */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800">১৬. সনদ অনুসারে নিজের জন্মতারিখ *</label>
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
                  <label className="text-xs font-bold text-slate-800">১৭. সনদ অনুসারে স্ত্রীর জন্মতারিখ *</label>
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
                    * কুইজে প্রবেশের সময় আপনার মোবাইল নম্বর ও সন্তানের এই নামটি দিতে হবে।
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
