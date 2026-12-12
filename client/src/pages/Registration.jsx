import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, Search, ArrowLeft, CalendarCheck } from 'lucide-react';

export default function Registration() {
  return (
    <div className="py-16 lg:py-24 bg-slate-50 min-h-[70vh] flex items-center">
      <div className="max-w-xl mx-auto px-4 sm:px-6 w-full">
        <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-emerald-100 text-center space-y-6">
          <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto border border-amber-200">
            <Lock className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <div className="text-gold-600 font-serif text-base tracking-wider">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-950">
              রেজিস্ট্রেশন কার্যক্রম সমাপ্ত হয়েছে
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              আল উয়ূন পরিষদ — বার্ষিক মিলনমেলা–২০২৬ (সপরিবার)-এর অনলাইন রেজিস্ট্রেশন কার্যক্রম নির্ধারিত সময় অনুযায়ী বন্ধ করা হয়েছে। নতুন করে আর নিবন্ধন করা যাবে না।
            </p>
          </div>

          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 text-xs sm:text-sm text-emerald-900 flex items-center justify-center space-x-2">
            <CalendarCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>ইতিমধ্যে নিবন্ধিত বন্ধুদের স্ট্যাটাস বা রসিদ দেখতে নিচের বাটনে ক্লিক করুন।</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to="/registration-status"
              className="btn bg-emerald-800 hover:bg-emerald-900 text-white font-bold w-full sm:w-auto"
            >
              <Search className="w-4 h-4 mr-1.5" /> রেজিস্ট্রেশন স্ট্যাটাস দেখুন
            </Link>
            <Link
              to="/"
              className="btn btn-outline border-slate-300 text-slate-700 hover:bg-slate-100 w-full sm:w-auto"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> মূল পাতায় ফিরুন
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
