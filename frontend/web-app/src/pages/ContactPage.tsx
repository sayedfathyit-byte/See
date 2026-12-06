import { ArrowRight, Mail, Phone, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';

export default function ContactPage() {
  const navigate = useNavigate();
  return (
    <main dir="rtl" className="min-h-screen bg-[#e5e7e6] px-4 py-6 text-slate-900 dark:bg-[#03111e] dark:text-slate-100">
      <section className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-[#0b1929]">
        <header className="flex items-center gap-3 bg-[#2596be] p-4 text-white">
          <button type="button" onClick={() => navigate(-1)} aria-label="رجوع" className="rounded-lg p-2 hover:bg-white/15"><ArrowRight className="h-5 w-5" /></button>
          <div><h1 className="text-lg font-extrabold">اتصل بنا</h1><p className="text-xs opacity-85">الدعم والتواصل مع SEEChat</p></div>
        </header>
        <div className="space-y-4 p-5">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <p className="text-xs text-slate-500">الاسم</p><p className="mt-1 font-bold">Sayed Fathi</p>
          </div>
          <a href="tel:+201018219964" className="flex items-center gap-3 rounded-xl border p-4 hover:border-[#2596be]">
            <Phone className="h-5 w-5 text-[#2596be]" /><span><span className="block text-xs text-slate-500">الهاتف</span><span dir="ltr" className="mt-1 block text-sm font-bold">01018219964</span></span>
          </a>
          <a href="mailto:sayed.fayhi@gmail.com" className="flex items-center gap-3 rounded-xl border p-4 hover:border-[#2596be]">
            <Mail className="h-5 w-5 text-[#2596be]" /><span><span className="block text-xs text-slate-500">البريد الإلكتروني</span><span dir="ltr" className="mt-1 block text-sm font-bold">sayed.fayhi@gmail.com</span></span>
          </a>
          {Capacitor.getPlatform() === 'android' && (
            <button type="button" onClick={() => window.dispatchEvent(new Event('seechat:open-permissions'))} className="flex w-full items-center gap-3 rounded-xl border p-4 text-right hover:border-[#2596be]">
              <ShieldCheck className="h-5 w-5 text-[#2596be]" /><span><span className="block text-sm font-bold">إعداد صلاحيات التطبيق</span><span className="mt-1 block text-xs text-slate-500">الإشعارات والميكروفون والعمل بالخلفية</span></span>
            </button>
          )}
          <button type="button" onClick={() => navigate('/')} className="w-full rounded-xl bg-[#2596be] px-4 py-3 text-sm font-bold text-white">العودة لقائمة الغرف</button>
        </div>
      </section>
    </main>
  );
}
