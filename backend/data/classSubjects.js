// Existing subject presets from setupAdminAddResultForm in public/js/script.js.
// Keep this exact class/section mapping as the source for marks entry and tracking.
const { normalizeClassName } = require('../utils/classSection');
const CLASS_SECTION_SUBJECTS = Object.freeze({
  'class 9|c': [
    'Website Design',
    'Fundamentals of Electro-System',
    'Fundamentals of Computer and Application',
    'Programming Principle & Concept in C Language',
    'Mathematics',
    'English',
    'Nepali',
    'Optional Mathematics',
    'Science',
  ],
  'class 9|a': ['Science', 'English', 'Nepali', 'Math', 'Economics', 'Social', 'Education'],
  'class 9|b': ['Science', 'English', 'Nepali', 'Math', 'Economics', 'Account', 'Social'],
  'class 10|c': [
    'Math',
    'Opt Math',
    'Science',
    'Digital Design & Microprocessor',
    'Data Based Management System',
    'Computer Hardware, Electronics Repair & Maintenance',
    'Data Structure & OOP Concept using C++',
    'English',
    'Nepali',
  ],
  'class 10|a': ['Education', 'Science', 'Math', 'Nepali', 'Social', 'English', 'Economics'],
  'class 10|b': ['Science', 'English', 'Nepali', 'Math', 'Economics', 'Account', 'Social'],
  'class 11|a': [
    'Compulsory English',
    'Compulsory Nepali',
    'Social Studies and Life Skill Education',
    'Major Nepali OR Major English (Optional I)',
    'Education and Development OR Population Studies (Optional II)',
    'Child Development and Learning (CDL) OR Health and Physical Education (Optional III)',
  ],
  'class 12|a': [
    'Compulsory English',
    'Compulsory Nepali',
    'Social Studies and Life Skill Education',
    'Major Nepali OR Major English (Optional I)',
    'Education and Development OR Population Studies (Optional II)',
    'Instructional Pedagogy OR Health and Physical Education (Optional III)',
  ],
  'class 11|b': [
    'Compulsory English',
    'Compulsory Nepali',
    'Social Studies and Life Skill Education',
    'Accounting (Optional I)',
    'Economics (Arthashastra) (Optional II)',
    'Computer Science (Optional III)',
  ],
  'class 12|b': [
    'Compulsory English',
    'Compulsory Nepali',
    'Social Studies and Life Skill Education',
    'Accounting (Optional I)',
    'Economics (Arthashastra) (Optional II)',
    'Computer Science (Optional III)',
  ],
  'class 11|c': [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Programming in Java',
    'Computer Organization & Architecture',
    'Web & Mobile Application Development',
    'Operating System',
    'English',
    'Nepali',
  ],
  'class 12|c': [
    'Physics',
    'Chemistry',
    'Mathematics',
    'Software Engineering and Project',
    'Contemporary Technology',
    'Computer Network',
    'Visual Programming',
    'English',
    'Social Studies',
  ],
});

function getClassSectionSubjects(className, section) {
  const key = `${normalizeClassName(className).toLowerCase()}|${String(section || '').trim().toLowerCase()}`;
  return (CLASS_SECTION_SUBJECTS[key] || []).map((name) => ({ name, mode: inferSubjectMode(name) }));
}

function normalizeSubjectName(name) {
  return String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function inferSubjectMode(name) {
  return /\b(computer|programming|software|website|web design|java|microprocessor|database|data base|data structure|visual programming|operating system|electro system|aoc|wmat|os)\b/i.test(String(name || '')) ? '50-50' : '75-25';
}

module.exports = { CLASS_SECTION_SUBJECTS, getClassSectionSubjects, normalizeSubjectName, inferSubjectMode };
