const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema({
  questionKey: { type: String, trim: true, index: true },
  questionType: { type: String, enum: ['reg', 'common', 'custom'], default: 'custom' },
  order: { type: Number, default: 0 },
  question: { type: String, required: true, trim: true },
  category: { type: String, default: 'সাধারণ জ্ঞান' },
  placeholder: { type: String, trim: true, default: 'Write answer in English' },
  options: [{ type: String, trim: true }],
  correctAnswer: { type: String, trim: true, default: '' },
  marks: { type: Number, default: 1 },
  difficulty: { type: String, enum: ['সহজ', 'মাঝারি', 'কঠিন'], default: 'সহজ' },
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('QuizQuestion', quizQuestionSchema);
