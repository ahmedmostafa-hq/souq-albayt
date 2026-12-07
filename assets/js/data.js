// اختيار مصدر البيانات للموقع كله من مكان واحد.
// 'supabase' = النسخة الشغالة حاليًا.  'firebase' = نسخة فايربيز (جاهزة للرجوع لها).
const BACKEND = 'supabase';

// لو غيّرت السطر اللي فوق لـ 'firebase'، شيل التعليق عن السطر اللي تحت وشيل اللي بعده.
// export * from './data-firebase.js?v=6';
export * from './data-supabase.js?v=6';
