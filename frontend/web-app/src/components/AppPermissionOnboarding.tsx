import { useEffect, useState } from 'react';
import { isNativeAndroid, requestNotificationPermission, SeeAppPermissions } from '../native/AppNotifications';

const ONBOARDING_KEY = 'seechat:android-permissions-v1';

function wasCompleted() {
  try { return localStorage.getItem(ONBOARDING_KEY) === 'done'; } catch { return false; }
}

export function AppPermissionOnboarding() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [permissionState, setPermissionState] = useState({ notifications: false, microphone: false, battery: false });

  useEffect(() => {
    if (!isNativeAndroid()) return;
    setOpen(!wasCompleted());
    const openSettings = () => setOpen(true);
    window.addEventListener('seechat:open-permissions', openSettings);
    return () => window.removeEventListener('seechat:open-permissions', openSettings);
  }, []);

  const enablePermissions = async () => {
    setBusy(true);
    setNotice('');
    const next = { notifications: false, microphone: false, battery: false };
    try {
      next.notifications = await requestNotificationPermission();
    } catch {
      setNotice('لم يسمح النظام بالإشعارات. يمكنك تغييرها لاحقاً من إعدادات الهاتف.');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      next.microphone = true;
    } catch {
      setNotice((current) => `${current ? `${current} ` : ''}لم يتم منح صلاحية الميكروفون؛ سيطلبها التطبيق عند استخدام الصوت.`);
    }
    try {
      const result = await SeeAppPermissions.requestBatteryOptimizationExemption();
      next.battery = result.exempt;
    } catch {
      setNotice((current) => `${current ? `${current} ` : ''}يمكنك السماح بالعمل غير المقيد من إعدادات البطارية لاحقاً.`);
    }
    setPermissionState(next);
    setBusy(false);
  };

  const finish = () => {
    try { localStorage.setItem(ONBOARDING_KEY, 'done'); } catch {}
    setOpen(false);
  };

  if (!open || !isNativeAndroid()) return null;
  return (
    <div className="fixed inset-0 z-[2000] grid place-items-center bg-slate-950/75 p-4" dir="rtl">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
        <h2 className="text-lg font-extrabold">تجهيز SEEChat على هاتفك</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          اطلب الإشعارات والميكروفون، ويمكنك السماح باستثناء تحسين البطارية للمساعدة في إبقاء اتصال الغرفة نشطاً. كل صلاحية يطلبها Android وتستطيع رفضها أو تعديلها لاحقاً من إعدادات الهاتف.
        </p>
        {notice && <p className="mt-3 rounded-lg bg-amber-100 p-2 text-xs leading-5 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{notice}</p>}
        {(permissionState.notifications || permissionState.microphone || permissionState.battery) && (
          <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <li>{permissionState.notifications ? '✓' : '○'} الإشعارات</li>
            <li>{permissionState.microphone ? '✓' : '○'} الميكروفون</li>
            <li>{permissionState.battery ? '✓' : '○'} العمل دون تقييد البطارية</li>
          </ul>
        )}
        <p className="mt-3 text-[11px] text-slate-500">السماح بالعمل بالخلفية قد يزيد استهلاك البطارية. Android قد يوقف التطبيق رغم ذلك حسب إعدادات الجهاز.</p>
        <div className="mt-5 flex gap-2">
          <button type="button" disabled={busy} onClick={enablePermissions} className="flex-1 rounded-lg bg-[#2596be] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-60">
            {busy ? 'جاري طلب الصلاحيات...' : 'طلب الصلاحيات'}
          </button>
          <button type="button" disabled={busy} onClick={finish} className="rounded-lg border px-3 py-2.5 text-sm font-bold disabled:opacity-60">لاحقاً</button>
        </div>
      </section>
    </div>
  );
}
