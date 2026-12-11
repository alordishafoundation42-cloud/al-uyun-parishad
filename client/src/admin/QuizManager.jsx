import React, { useState, useEffect } from 'react';
import { 
  Award, 
  Clock, 
  Plus, 
  Trash2, 
  Edit3, 
  CheckCircle, 
  Send, 
  Eye, 
  XCircle, 
  Trophy, 
  Medal,
  Settings,
  HelpCircle,
  RefreshCw,
  ExternalLink,
  Users,
  CheckCircle2,
  PhoneCall,
  FileCheck,
  X
} from 'lucide-react';
import api from '../services/api';

export default function QuizManager() {
  const [activeTab, setActiveTab] = useState('settings'); // 'settings' | 'questions' | 'rankings'
  const [quizSettings, setQuizSettings] = useState({
    quizDate: '১২ ডিসেম্বর ২০২৬, শনিবার',
    quizOpeningTime: '11:00 AM',
    quizDurationMinutes: 20,
    isQuizEnabled: true,
    isQuizResultsPublished: false
  });

  const [questions, setQuestions] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [leaderboardQuestions, setLeaderboardQuestions] = useState([]);
  const [leaderboardStats, setLeaderboardStats] = useState({
    totalAttempts: 0,
    completedCount: 0,
    inProgressCount: 0
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Manual Answer Review modal state
  const [reviewAttempt, setReviewAttempt] = useState(null);
  const [reviewAnswers, setReviewAnswers] = useState([]);
  const [savingReview, setSavingReview] = useState(false);

  // Question modal state
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionForm, setQuestionForm] = useState({
    question: '',
    category: 'সাধারণ জ্ঞান',
    placeholder: 'Write answer in English',
    options: [],
    correctAnswer: '',
    marks: 1,
    difficulty: 'সহজ',
    isActive: true
  });

  // Preview modal state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState(null);
  const [previewMode, setPreviewMode] = useState('single'); // 'single' | 'full'
  const [previewIndex, setPreviewIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');

  // Bengali number converter
  const toBangla = (num) => {
    if (num === null || num === undefined) return '';
    const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, (w) => digits[+w]);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Settings
      try {
        const setRes = await api.get('/settings');
        if (setRes.data.success) {
          setQuizSettings(setRes.data.data);
        }
      } catch (err) {
        console.warn('Settings load error:', err.message);
      }

      // 2. Questions
      try {
        const qRes = await api.get('/admin/quiz/questions');
        if (qRes.data.success && Array.isArray(qRes.data.data)) {
          setQuestions(qRes.data.data);
        }
      } catch (err) {
        console.warn('Questions load error:', err.message);
      }

      // 3. Real-time Leaderboard & Attempts (Admin)
      try {
        const rRes = await api.get('/admin/quiz/leaderboard');
        if (rRes.data.success && rRes.data.data) {
          const lbData = rRes.data.data;
          setRankings(lbData.rankings || []);
          setLeaderboardQuestions(lbData.questions || []);
          if (lbData.isPublished !== undefined) {
            setQuizSettings(prev => ({ ...prev, isQuizResultsPublished: lbData.isPublished }));
          }
          setLeaderboardStats({
            totalAttempts: lbData.totalAttempts || 0,
            completedCount: lbData.completedCount || 0,
            inProgressCount: lbData.inProgressCount || 0
          });
        }
      } catch (err) {
        console.warn('Leaderboard load error:', err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Save Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/quiz/settings', quizSettings);
      setMessage('কুইজ সময়সূচি ও সেটিংস সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      alert(err.message || 'সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  // Publish / Unpublish Results
  const handlePublishResults = async () => {
    if (!window.confirm('আপনি কি চূড়ান্ত ফলাফল প্রকাশ করতে চান? ফলাফল প্রকাশ হলে শীর্ষ বিজয়ীদের তালিকা উন্মুক্ত হবে এবং সকল অভিভাবকের ইমেইলে স্বয়ংক্রিয় ফলাফল চলে যাবে।')) return;

    try {
      const res = await api.post('/admin/quiz/publish-results');
      setMessage(res.data.message || 'ফলাফল সফলভাবে প্রকাশিত ও ইমেইল প্রেরিত হয়েছে।');
      setQuizSettings(prev => ({ ...prev, isQuizResultsPublished: true }));
      loadData();
    } catch (err) {
      alert(err.message || 'ফলাফল প্রকাশে সমস্যা হয়েছে।');
    }
  };

  const handleUnpublishResults = async () => {
    if (!window.confirm('ফলাফল অপ্রকাশিত করতে চান?')) return;
    try {
      await api.post('/admin/quiz/unpublish-results');
      setMessage('ফলাফল অপ্রকাশিত করা হয়েছে।');
      setQuizSettings(prev => ({ ...prev, isQuizResultsPublished: false }));
      loadData();
    } catch (err) {
      alert(err.message || 'ব্যর্থ হয়েছে।');
    }
  };

  // Question CRUD
  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!questionForm.question || !questionForm.question.trim()) {
      alert('প্রশ্নের লেখাটি দিন।');
      return;
    }

    try {
      if (editingQuestion) {
        await api.put(`/admin/quiz/questions/${editingQuestion._id}`, questionForm);
        setMessage('প্রশ্নটি আপডেট করা হয়েছে।');
      } else {
        await api.post('/admin/quiz/questions', questionForm);
        setMessage('নতুন প্রশ্ন সফলভাবে যুক্ত হয়েছে।');
      }
      setShowQuestionModal(false);
      setEditingQuestion(null);
      loadData();
    } catch (err) {
      alert(err.message || 'প্রশ্ন সংরক্ষণ ব্যর্থ হয়েছে।');
    }
  };

  // Open manual answer review modal for a participant
  const openReviewModal = (rankingRow) => {
    const qSource = leaderboardQuestions.length > 0
      ? leaderboardQuestions
      : questions.map(q => ({ id: q.questionKey || String(q._id), question: q.question, marks: q.marks || 1 }));

    const existingMap = {};
    (rankingRow.answers || []).forEach(a => {
      existingMap[a.questionId] = a;
    });

    const merged = qSource.map((q) => {
      const ans = existingMap[q.id];
      return {
        questionId: q.id,
        questionText: q.question,
        expectedAnswer: rankingRow.expectedAnswers?.[q.id] || '',
        selectedOption: ans?.selectedOption || '',
        isCorrect: Boolean(ans?.isCorrect),
        marksObtained: ans?.isCorrect ? (q.marks || 1) : 0,
        marks: q.marks || 1
      };
    });

    setReviewAttempt(rankingRow);
    setReviewAnswers(merged);
  };

  const toggleReviewAnswer = (questionId, forceCorrect) => {
    setReviewAnswers(prev =>
      prev.map(a =>
        a.questionId === questionId
          ? { ...a, isCorrect: forceCorrect, marksObtained: forceCorrect ? (a.marks || 1) : 0 }
          : a
      )
    );
  };

  const handleSaveReview = async () => {
    if (!reviewAttempt) return;
    setSavingReview(true);
    try {
      const payload = reviewAnswers.map(a => ({
        questionId: a.questionId,
        selectedOption: a.selectedOption,
        isCorrect: a.isCorrect,
        marksObtained: a.isCorrect ? (a.marks || 1) : 0
      }));
      const res = await api.put(`/admin/quiz/attempts/${reviewAttempt.attemptId}/review`, { answers: payload });
      setMessage(res.data?.message || 'ম্যানুয়াল যাচাই সংরক্ষিত হয়েছে।');
      setReviewAttempt(null);
      loadData();
    } catch (err) {
      alert(err.message || 'ম্যানুয়াল যাচাই সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setSavingReview(false);
    }
  };

  const handleDeleteQuestion = async (id) => {
    if (!window.confirm('প্রশ্নটি মুছে ফেলতে চান?')) return;
    try {
      await api.delete(`/admin/quiz/questions/${id}`);
      setMessage('প্রশ্নটি মুছে ফেলা হয়েছে।');
      loadData();
    } catch (err) {
      alert(err.message || 'মুছে ফেলতে ব্যর্থ হয়েছে।');
    }
  };

  // Open single question preview
  const openSinglePreview = (q) => {
    setPreviewQuestion(q);
    setPreviewMode('single');
    setSelectedAnswer('');
    setShowPreviewModal(true);
  };

  // Open full quiz preview (all active questions)
  const openFullPreview = () => {
    const active = questions.filter(q => q.isActive !== false);
    if (active.length === 0) { alert('কোনো সক্রিয় প্রশ্ন নেই।'); return; }
    setPreviewMode('full');
    setPreviewIndex(0);
    setPreviewQuestion(active[0]);
    setSelectedAnswer('');
    setShowPreviewModal(true);
  };

  const goNextPreview = () => {
    const active = questions.filter(q => q.isActive !== false);
    const next = previewIndex + 1;
    if (next < active.length) {
      setPreviewIndex(next);
      setPreviewQuestion(active[next]);
      setSelectedAnswer('');
    }
  };

  const goPrevPreview = () => {
    const active = questions.filter(q => q.isActive !== false);
    const prev = previewIndex - 1;
    if (prev >= 0) {
      setPreviewIndex(prev);
      setPreviewQuestion(active[prev]);
      setSelectedAnswer('');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">কুইজ প্রতিযোগিতা ব্যবস্থাপনা</h1>
          <p className="text-xs text-slate-500">ভেন্যুর কুইজ সময়, প্রশ্নব্যাংক, মেধা তালিকা ও ফলাফল প্রকাশ</p>
        </div>

        <div className="flex items-center space-x-2">
          {quizSettings.isQuizResultsPublished ? (
            <button
              onClick={handleUnpublishResults}
              className="btn btn-sm btn-outline border-amber-600 text-amber-800 hover:bg-amber-600 hover:text-white"
            >
              ফলাফল অপ্রকাশিত করুন
            </button>
          ) : (
            <button
              onClick={handlePublishResults}
              className="btn btn-sm bg-gold-600 hover:bg-gold-700 text-emerald-950 font-bold shadow-md"
            >
              <Trophy className="w-4 h-4 mr-1.5" /> চূড়ান্ত ফলাফল প্রকাশ করুন
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="p-4 bg-emerald-50 border-l-4 border-emerald-600 rounded-r-xl text-emerald-900 text-xs font-semibold">
          {message}
        </div>
      )}

      {/* Tabs */}
      <div className="flex space-x-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'settings'
              ? 'border-emerald-800 text-emerald-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          কুইজ সময় ও নিয়ন্ত্রণ
        </button>
        <button
          onClick={() => setActiveTab('questions')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'questions'
              ? 'border-emerald-800 text-emerald-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          প্রশ্নভান্ডার ({toBangla(questions.length)})
        </button>
        <button
          onClick={() => setActiveTab('rankings')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'rankings'
              ? 'border-emerald-800 text-emerald-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          মেধা তালিকা ও প্রচেষ্টা ({toBangla(rankings.length)})
        </button>
      </div>

      {/* TAB 1: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 max-w-2xl space-y-6">
          <h2 className="text-lg font-bold text-slate-900 border-b pb-3 flex items-center">
            <Clock className="w-5 h-5 mr-2 text-gold-600" />
            ভেন্যু কুইজ সময়সূচি কনফিগারেশন
          </h2>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold block mb-1">কুইজের তারিখ</label>
                <input
                  type="text"
                  value={quizSettings.quizDate}
                  onChange={(e) => setQuizSettings({ ...quizSettings, quizDate: e.target.value })}
                  className="input input-bordered input-sm w-full"
                  required
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">শুরুর সময়</label>
                <input
                  type="text"
                  value={quizSettings.quizOpeningTime}
                  onChange={(e) => setQuizSettings({ ...quizSettings, quizOpeningTime: e.target.value })}
                  className="input input-bordered input-sm w-full"
                  required
                />
              </div>
            </div>

            <div>
              <label className="font-semibold block mb-1">প্রতিটি শিশুর জন্য সময়সীমা (মিনিট)</label>
              <input
                type="number"
                min="5"
                max="60"
                value={quizSettings.quizDurationMinutes}
                onChange={(e) => setQuizSettings({ ...quizSettings, quizDurationMinutes: Number(e.target.value) })}
                className="input input-bordered input-sm w-32 font-mono"
                required
              />
            </div>

            <div className="pt-2 border-t space-y-3">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quizSettings.isQuizEnabled}
                  onChange={(e) => setQuizSettings({ ...quizSettings, isQuizEnabled: e.target.checked })}
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="font-bold text-slate-800">কুইজ অ্যাক্সেস সক্রিয় (Enable Quiz Participation)</span>
              </label>
              <p className="text-[11px] text-slate-400 pl-7">
                বন্ধ রাখলে ভেন্যুর শিশুরা কুইজে প্রবেশ করতে পারবে না।
              </p>
            </div>

            <div className="pt-4">
              <button type="submit" className="btn btn-sm btn-primary bg-emerald-800 text-white">
                সেটিংস সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: QUESTIONS MANAGEMENT */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <span className="text-xs text-slate-500">
              * নোট: বাবার নিবন্ধিত তথ্যভিত্তিক প্রশ্নগুলো পিতার আসল প্রোফাইল থেকে স্বয়ংক্রিয়ভাবে সার্ভার জেনারেট করে।
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={openFullPreview}
                className="btn btn-sm btn-outline border-emerald-800 text-emerald-800 hover:bg-emerald-800 hover:text-white"
                title="সকল সক্রিয় প্রশ্নের লাইভ কুইজ প্রিভিউ"
              >
                <Eye className="w-4 h-4 mr-1" /> সম্পূর্ণ কুইজ প্রিভিউ
              </button>
              <button
                onClick={() => {
                  setEditingQuestion(null);
                  setQuestionForm({
                    question: '',
                    category: 'সাধারণ জ্ঞান',
                    options: ['', '', '', ''],
                    correctAnswer: '',
                    marks: 1,
                    difficulty: 'সহজ',
                    isActive: true
                  });
                  setShowQuestionModal(true);
                }}
                className="btn btn-sm bg-emerald-800 hover:bg-emerald-900 text-white"
              >
                <Plus className="w-4 h-4 mr-1" /> নতুন প্রশ্ন যুক্ত করুন
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {questions.map((q, idx) => (
              <div key={q._id || idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 text-xs">
                <div className="flex justify-between items-start">
                  <span className="badge badge-outline text-[11px] font-semibold">{q.category}</span>
                  <div className="space-x-1 flex items-center">
                    <button
                      onClick={() => openSinglePreview(q)}
                      className="p-1 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded"
                      title="প্রশ্নের প্রিভিউ দেখুন"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingQuestion(q);
                        setQuestionForm(q);
                        setShowQuestionModal(true);
                      }}
                      className="p-1 text-slate-600 hover:text-emerald-800 hover:bg-slate-100 rounded"
                      title="সম্পাদনা করুন"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteQuestion(q._id)}
                      className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="font-bold text-slate-900 text-sm">
                  <span className="text-emerald-700 font-mono mr-1.5">#{toBangla(idx + 1)}</span>
                  {q.question}
                </h3>

                {Array.isArray(q.options) && q.options.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, oIdx) => (
                      <div
                        key={oIdx}
                        className={`p-2 rounded-lg border text-[11px] ${
                          opt === q.correctAnswer
                            ? 'bg-emerald-50 border-emerald-500 font-bold text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {opt} {opt === q.correctAnswer && '✓ (সঠিক)'}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1">
                    <div className="text-slate-500">
                      ধরন: <strong className="text-slate-700">{q.questionType === 'reg' ? 'রেজিস্ট্রেশন তথ্যভিত্তিক (English Box)' : 'সাধারণ প্রশ্ন (English Box)'}</strong>
                    </div>
                    {q.correctAnswer && (
                      <div className="text-emerald-800">
                        নমুনা উত্তর: <strong className="font-mono">{q.correctAnswer}</strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: RANKINGS & ATTEMPTS */}
      {activeTab === 'rankings' && (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[11px] text-slate-500 font-semibold block">মোট অংশগ্রহণকারী সন্তান</span>
              <div className="text-2xl font-extrabold text-emerald-950 font-mono">
                {toBangla(leaderboardStats.totalAttempts || rankings.length)}
              </div>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[11px] text-slate-500 font-semibold block">কুইজ সম্পন্ন করেছে</span>
              <div className="text-2xl font-extrabold text-emerald-700 font-mono">
                {toBangla(leaderboardStats.completedCount || rankings.filter(r => r.attemptStatus !== 'InProgress').length)}
              </div>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[11px] text-slate-500 font-semibold block">চলমান / পরীক্ষা দিচ্ছে</span>
              <div className="text-2xl font-extrabold text-amber-600 font-mono">
                {toBangla(leaderboardStats.inProgressCount || 0)}
              </div>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[11px] text-slate-500 font-semibold block">সর্বোচ্চ প্রাপ্ত স্কোর</span>
              <div className="text-2xl font-extrabold text-gold-600 font-mono">
                {rankings.length > 0 ? `${toBangla(rankings[0].score)}/${toBangla(rankings[0].totalMarks || 20)}` : '০'}
              </div>
            </div>
          </div>

          {/* Main Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-4 gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                  <Trophy className="w-5 h-5 text-gold-500" />
                  <span>কুইজ মেধা তালিকা ও রিয়েল-টাইম স্কোর</span>
                </h2>
                <p className="text-xs text-slate-500">
                  সঠিক উত্তরের সংখ্যা এবং সম্পন্ন করার দ্রুততার (টাইমিং) ওপর ভিত্তি করে স্বয়ংক্রিয় ক্রম
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadData}
                  disabled={loading}
                  className="btn btn-sm btn-outline border-slate-300 text-slate-700 hover:bg-slate-100"
                  title="রিফ্রেশ করুন"
                >
                  <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
                  রিফ্রেশ
                </button>

                <a
                  href="/quiz-results"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-outline border-emerald-700 text-emerald-800 hover:bg-emerald-50"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1" /> পাবলিক ফলাফল পাতা
                </a>

                {quizSettings.isQuizResultsPublished ? (
                  <button
                    type="button"
                    onClick={handleUnpublishResults}
                    className="btn btn-sm btn-outline border-red-500 text-red-700 hover:bg-red-50 font-bold"
                  >
                    ফলাফল অপ্রকাশিত করুন
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePublishResults}
                    className="btn btn-sm bg-gold-600 hover:bg-gold-700 text-emerald-950 font-bold shadow-md"
                  >
                    <Trophy className="w-4 h-4 mr-1.5" /> চূড়ান্ত ফলাফল প্রকাশ করুন
                  </button>
                )}
              </div>
            </div>

            {/* Publication Banner */}
            <div className={`p-4 rounded-2xl border text-xs sm:text-sm flex items-center justify-between ${
              quizSettings.isQuizResultsPublished
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}>
              <div className="flex items-center space-x-2">
                {quizSettings.isQuizResultsPublished ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span><strong>ফলাফল প্রকাশিত হয়েছে:</strong> ওয়েবসাইটে শীর্ষ বিজয়ীদের তালিকা উন্মুক্ত এবং সকল অভিভাবক ফলাফল দেখতে পাচ্ছেন।</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span><strong>ফলাফল অপ্রকাশিত (ড্রাফট মোড):</strong> কেবলমাত্র অ্যাডমিন এই মেধা তালিকা দেখতে পাচ্ছেন। ভেন্যুর অনুষ্ঠান শেষে "চূড়ান্ত ফলাফল প্রকাশ করুন" বাটনে ক্লিক করলে তা ওয়েবসাইটে প্রদর্শিত হবে।</span>
                  </>
                )}
              </div>
            </div>

            {rankings.length === 0 ? (
              <div className="p-12 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-2">
                <Users className="w-12 h-12 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">এখনো কোনো সন্তান কুইজে অংশগ্রহণ করেনি</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  নিবন্ধিত সন্তানেরা যখন <strong>/quiz</strong> পেইজে বাবার মোবাইল নম্বর দিয়ে কুইজ শুরু ও সম্পন্ন করবে, তাদের স্কোর ও সমাপ্তির সময় এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <tr>
                      <th className="w-20">স্থান (Rank)</th>
                      <th>সন্তানের নাম</th>
                      <th>পিতার নাম ও রেজিস্ট্রেশন</th>
                      <th>পিতার মোবাইল</th>
                      <th className="text-center">প্রাপ্ত স্কোর</th>
                      <th>সময় লেগেছে</th>
                      <th>স্বীকৃতি / পুরস্কার</th>
                      <th className="text-right">উত্তরপত্র যাচাই</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rankings.map((r) => (
                      <tr key={r.rank} className={r.rank <= 3 ? 'bg-amber-50/40 font-semibold' : 'hover:bg-slate-50'}>
                        <td className="font-bold font-mono">
                          {r.rank <= 3 ? (
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border shadow-2xs ${
                              r.rank === 1
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : r.rank === 2
                                ? 'bg-slate-100 text-slate-800 border-slate-300'
                                : 'bg-orange-50 text-orange-900 border-orange-200'
                            }`}>
                              <Medal className="w-3.5 h-3.5 mr-1 text-gold-600" /> #{toBangla(r.rank)}
                            </span>
                          ) : (
                            <span className="text-slate-600 pl-2">#{toBangla(r.rank)}</span>
                          )}
                        </td>
                        <td>
                          <div className="font-bold text-slate-900 text-sm">{r.childName}</div>
                          {r.attemptStatus && (
                            <span className={`text-[10px] font-medium ${
                              r.attemptStatus === 'Completed' ? 'text-emerald-700' : 'text-amber-700'
                            }`}>
                              {r.attemptStatus === 'Completed' ? 'সম্পন্ন ✓' : 'চলমান / সমাপ্ত'}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="font-semibold text-slate-800">{r.fatherName}</div>
                          {r.registrationNumber && r.registrationNumber !== 'N/A' && (
                            <span className="font-mono text-[11px] text-slate-400">
                              {r.registrationNumber}
                            </span>
                          )}
                        </td>
                        <td>
                          {r.fatherMobile && r.fatherMobile !== 'N/A' ? (
                            <a
                              href={`tel:${r.fatherMobile}`}
                              className="font-mono text-emerald-800 hover:underline inline-flex items-center space-x-1"
                              title="কল করুন"
                            >
                              <PhoneCall className="w-3 h-3 text-slate-400" />
                              <span>{r.fatherMobile}</span>
                            </a>
                          ) : (
                            <span className="text-slate-400 font-mono">N/A</span>
                          )}
                        </td>
                        <td className="text-center font-mono font-bold text-emerald-800 text-sm">
                          {toBangla(r.score)} / {toBangla(r.totalMarks || 20)}
                        </td>
                        <td className="font-mono text-slate-600">{toBangla(r.completionTime)}</td>
                        <td>
                          {r.rank === 1 && (
                            <span className="badge badge-warning text-xs font-bold shadow-2xs">
                              🏆 ১ম স্থান (চ্যাম্পিয়ন)
                            </span>
                          )}
                          {r.rank === 2 && (
                            <span className="badge badge-neutral text-xs font-bold">
                              🥈 ২য় স্থান (রানার-আপ)
                            </span>
                          )}
                          {r.rank === 3 && (
                            <span className="badge badge-outline border-amber-600 text-amber-900 text-xs font-bold">
                              🥉 ৩য় স্থান (বিশেষ পুরস্কার)
                            </span>
                          )}
                          {r.rank > 3 && (
                            <span className="text-[11px] text-slate-500">সাধারণ অংশগ্রহণকারী</span>
                          )}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => openReviewModal(r)}
                            className="btn btn-xs bg-emerald-800 hover:bg-emerald-900 text-white font-semibold"
                          >
                            <FileCheck className="w-3.5 h-3.5 mr-1" /> উত্তর দেখুন / যাচাই
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      {showQuestionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs">
            <h2 className="text-base font-bold text-slate-900 border-b pb-2">
              {editingQuestion ? 'প্রশ্ন সংশোধন' : 'নতুন প্রশ্ন যুক্ত করুন'}
            </h2>

            <form onSubmit={handleSaveQuestion} className="space-y-3">
              <div>
                <label className="font-semibold block mb-1">প্রশ্ন *</label>
                <input
                  type="text"
                  value={questionForm.question}
                  onChange={(e) => setQuestionForm({ ...questionForm, question: e.target.value })}
                  placeholder="প্রশ্ন লিখুন..."
                  className="input input-bordered input-sm w-full"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">ক্যাটাগরি</label>
                  <input
                    type="text"
                    value={questionForm.category || ''}
                    onChange={(e) => setQuestionForm({ ...questionForm, category: e.target.value })}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">নম্বর (Marks)</label>
                  <input
                    type="number"
                    min="1"
                    value={questionForm.marks || 1}
                    onChange={(e) => setQuestionForm({ ...questionForm, marks: Number(e.target.value) || 1 })}
                    className="input input-bordered input-sm w-full font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">উত্তর বক্সের হিন্ট (Placeholder — ইংরেজিতে)</label>
                <input
                  type="text"
                  value={questionForm.placeholder || ''}
                  onChange={(e) => setQuestionForm({ ...questionForm, placeholder: e.target.value })}
                  placeholder="Write answer in English"
                  className="input input-bordered input-sm w-full"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  সঠিক / নমুনা উত্তর (ইংরেজিতে)
                </label>
                <input
                  type="text"
                  value={questionForm.correctAnswer || ''}
                  onChange={(e) => setQuestionForm({ ...questionForm, correctAnswer: e.target.value })}
                  placeholder="রেজিস্ট্রেশন প্রশ্নের ক্ষেত্রে ফাঁকা রাখুন; সাধারণ প্রশ্নে ইংরেজি উত্তর দিন"
                  className="input input-bordered input-sm w-full"
                />
                <span className="text-[11px] text-slate-400">
                  * রেজিস্ট্রেশন-ভিত্তিক প্রশ্নের উত্তর ফরম থেকে স্বয়ংক্রিয়ভাবে যাচাই হয়।
                </span>
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  checked={questionForm.isActive !== false}
                  onChange={(e) => setQuestionForm({ ...questionForm, isActive: e.target.checked })}
                  className="checkbox checkbox-xs checkbox-primary"
                />
                <span className="font-medium text-slate-700">প্রশ্নটি কুইজে সক্রিয় রাখুন</span>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t">
                <button type="button" onClick={() => setShowQuestionModal(false)} className="btn btn-xs btn-ghost">বাতিল</button>
                <button type="submit" className="btn btn-xs btn-primary bg-emerald-800 text-white font-bold">সংরক্ষণ করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Answer Review Modal */}
      {reviewAttempt && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-bold flex items-center space-x-2">
                  <FileCheck className="w-5 h-5 text-gold-400" />
                  <span>উত্তরপত্র পর্যালোচনা ও ম্যানুয়াল যাচাই</span>
                </h2>
                <p className="text-xs text-emerald-200 mt-0.5">
                  অংশগ্রহণকারী: <strong className="text-white">{reviewAttempt.childName}</strong> | পিতা: {reviewAttempt.fatherName} ({reviewAttempt.registrationNumber})
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <div className="px-3 py-1.5 rounded-xl bg-emerald-900 border border-gold-500/40 text-xs font-mono font-bold text-gold-300">
                  স্কোর: {toBangla(reviewAnswers.filter(a => a.isCorrect).reduce((s, a) => s + (a.marks || 1), 0))} / {toBangla(reviewAnswers.length || 20)}
                </div>
                <button
                  type="button"
                  onClick={() => setReviewAttempt(null)}
                  className="p-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Answers List */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-3 flex-1 bg-slate-50">
              {reviewAnswers.map((item, idx) => (
                <div
                  key={item.questionId}
                  className={`p-4 rounded-2xl border bg-white shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    item.isCorrect ? 'border-emerald-200' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="text-xs font-bold text-slate-900">
                      <span className="text-emerald-800 font-mono mr-1.5">#{toBangla(idx + 1)}</span>
                      {item.questionText}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="text-[10px] text-slate-400 block">অংশগ্রহণকারীর উত্তর:</span>
                        <span className={`font-mono font-semibold ${item.selectedOption ? 'text-slate-900' : 'text-slate-400 italic'}`}>
                          {item.selectedOption || '(উত্তর দেওয়া হয়নি)'}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-emerald-50/50 border border-emerald-100">
                        <span className="text-[10px] text-emerald-700 block">নিবন্ধিত / প্রত্যাশিত উত্তর:</span>
                        <span className="font-mono font-semibold text-emerald-900">
                          {item.expectedAnswer || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Manual Right / Wrong Toggle */}
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleReviewAnswer(item.questionId, true)}
                      className={`btn btn-xs ${
                        item.isCorrect
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'btn-outline border-slate-300 text-slate-600'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5 mr-1" /> সঠিক
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReviewAnswer(item.questionId, false)}
                      className={`btn btn-xs ${
                        !item.isCorrect
                          ? 'bg-red-600 text-white border-red-600'
                          : 'btn-outline border-slate-300 text-slate-600'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" /> ভুল
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                বানান সামান্য ভিন্ন হলে বা হাতে যাচাই করে সঠিক/ভুল পরিবর্তন করে সংরক্ষণ করুন।
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setReviewAttempt(null)}
                  className="btn btn-sm btn-ghost"
                >
                  বন্ধ করুন
                </button>
                <button
                  type="button"
                  disabled={savingReview}
                  onClick={handleSaveReview}
                  className="btn btn-sm bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-5"
                >
                  {savingReview ? <span className="loading loading-spinner loading-xs"></span> : 'ম্যানুয়াল স্কোর সংরক্ষণ করুন'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Question / Quiz Live Preview Modal */}
      {showPreviewModal && previewQuestion && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-emerald-100 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <span className="badge badge-accent bg-emerald-100 text-emerald-800 border-emerald-200 text-xs font-bold">
                  {previewMode === 'full' ? `কুইজ প্রিভিউ (${toBangla(previewIndex + 1)}/${toBangla(questions.filter(q => q.isActive !== false).length)})` : 'প্রশ্নের প্রিভিউ'}
                </span>
                <span className="badge badge-outline text-[11px] font-semibold">{previewQuestion.category || 'সাধারণ জ্ঞান'}</span>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="btn btn-circle btn-ghost btn-xs text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {/* Child-friendly quiz view simulator */}
            <div className="bg-gradient-to-br from-emerald-900 to-teal-950 p-6 rounded-2xl text-white shadow-inner space-y-5">
              <div className="flex justify-between items-center text-xs text-emerald-200/80 border-b border-emerald-800/60 pb-3">
                <div className="flex items-center space-x-1.5">
                  <Clock className="w-3.5 h-3.5 text-gold-400" />
                  <span>সময় বাকি: <span className="font-mono font-bold text-white">১৮:৪৫ মিনিট</span></span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Award className="w-3.5 h-3.5 text-gold-400" />
                  <span>মান: <span className="font-mono font-bold text-white">{toBangla(previewQuestion.marks || 1)}</span></span>
                </div>
              </div>

              {/* Question Text */}
              <div className="py-2">
                <span className="text-xs text-emerald-300 font-semibold block mb-1">
                  প্রশ্ন {previewMode === 'full' ? toBangla(previewIndex + 1) : '১'}:
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white leading-relaxed">
                  {previewQuestion.question}
                </h3>
              </div>

              {/* Options */}
              <div className="space-y-2.5 pt-1">
                {previewQuestion.options?.map((opt, idx) => {
                  const isCorrect = opt === previewQuestion.correctAnswer;
                  const isSelected = selectedAnswer === opt;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedAnswer(opt)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between text-xs sm:text-sm ${
                        isSelected
                          ? 'bg-gold-500 text-emerald-950 border-gold-400 font-bold shadow-md'
                          : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border ${
                          isSelected ? 'bg-emerald-950 text-gold-400 border-gold-400' : 'bg-white/10 text-emerald-200 border-white/20'
                        }`}>
                          {toBangla(idx + 1)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {isCorrect && (
                        <span className="text-[10px] bg-emerald-600/90 text-white px-2 py-0.5 rounded font-mono">
                          সঠিক উত্তর
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Answer verification alert for admin */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-600">ডাটাবেজ সঠিক উত্তর: </span>
                <span className="font-bold text-emerald-800">{previewQuestion.correctAnswer}</span>
              </div>
              {selectedAnswer && (
                <div>
                  {selectedAnswer === previewQuestion.correctAnswer ? (
                    <span className="text-emerald-700 font-bold flex items-center">
                      <CheckCircle className="w-3.5 h-3.5 mr-1" /> সঠিক নির্বাচিত হয়েছে!
                    </span>
                  ) : (
                    <span className="text-red-600 font-bold flex items-center">
                      <XCircle className="w-3.5 h-3.5 mr-1" /> ভুল অপশন নির্বাচিত
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="flex justify-between items-center pt-2 border-t border-slate-100">
              {previewMode === 'full' ? (
                <>
                  <button
                    onClick={goPrevPreview}
                    disabled={previewIndex === 0}
                    className="btn btn-xs btn-outline border-slate-300 text-slate-700 disabled:opacity-40"
                  >
                    ← পূর্ববর্তী
                  </button>
                  <span className="text-xs text-slate-500 font-mono">
                    {toBangla(previewIndex + 1)} / {toBangla(questions.filter(q => q.isActive !== false).length)}
                  </span>
                  <button
                    onClick={goNextPreview}
                    disabled={previewIndex >= questions.filter(q => q.isActive !== false).length - 1}
                    className="btn btn-xs bg-emerald-800 hover:bg-emerald-900 text-white disabled:opacity-40"
                  >
                    পরবর্তী →
                  </button>
                </>
              ) : (
                <div className="w-full flex justify-end">
                  <button
                    onClick={() => setShowPreviewModal(false)}
                    className="btn btn-xs bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-4"
                  >
                    বন্ধ করুন
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
