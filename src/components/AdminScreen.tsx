import React, { useState } from 'react';
import { BookOpen, Plus, ArrowLeft, CheckCircle2, Layers } from 'lucide-react';
import { Lesson } from '../types';

interface AdminScreenProps {
  lessons: Lesson[];
  onAddLesson: (newLesson: Lesson) => void;
  onBackToDashboard: () => void;
}

export const AdminScreen: React.FC<AdminScreenProps> = ({
  lessons,
  onAddLesson,
  onBackToDashboard,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Custom Drills');
  const [level, setLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');
  const [addedNotice, setAddedNotice] = useState<string | null>(null);

  const completedLessonsCount = lessons.filter((l) => l.completed).length;
  const unlockedLessonsCount = lessons.filter((l) => l.isUnlocked).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const newL: Lesson = {
      id: lessons.length + 1,
      title: title.trim(),
      category: category.trim() || 'Custom Drills',
      level,
      content: content.trim(),
      description: description.trim(),
      isUnlocked: true,
      completed: false,
    };

    onAddLesson(newL);
    setAddedNotice(`Added "${newL.title}" to the Learn curriculum.`);
    setTitle('');
    setContent('');
    setDescription('');
    setTimeout(() => setAddedNotice(null), 4000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 sm:py-5 space-y-5 animate-fadeIn">
      <div className="flex items-center space-x-3.5">
        <button
          type="button"
          aria-label="Back to Dashboard"
          onClick={onBackToDashboard}
          className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Curriculum Manager</h1>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-0.5">Create and unlock custom typing lessons for your current session.</p>
        </div>
      </div>

      {addedNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-4 py-3 rounded-2xl text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{addedNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <span>Total Lessons</span>
          </span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{lessons.length}</h3>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-500" />
            <span>Unlocked Lessons</span>
          </span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">{unlockedLessonsCount}</h3>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Completed This Session</span>
          </span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{completedLessonsCount}</h3>
        </div>
      </div>

      {/* Add Lesson Form */}
      <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-center space-x-3">
          <div className="p-3 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
            <Plus className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Create New Lesson</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">Add custom curriculum exercises to the PrimeTypist course catalog.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Lesson Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Advanced Brackets"
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none text-slate-800 dark:text-slate-100 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Category</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Syntax Drills"
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none text-slate-800 dark:text-slate-100 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as any)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium text-slate-800 dark:text-slate-100 text-sm cursor-pointer"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of lesson objectives..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none text-slate-800 dark:text-slate-100 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">Exercise Content Text</label>
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Type characters or words students must practice..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none text-slate-800 dark:text-slate-100 text-sm font-mono"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-8 py-3.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md transition flex items-center space-x-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>Publish Lesson</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
