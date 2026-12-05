import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Upload, Check, Sparkles, Eye, MessageSquarePlus, Trash2 } from 'lucide-react';
import { api, API_BASE } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PROFILE_BADGE_ICONS, renderAvatar } from '../components/AvatarPickerModal';
import { getFlagUrl } from '../data/flags';

const API_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');
function resolveMediaUrl(url?: string) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

const COUNTRIES = [
  { code: '', label: 'غير محدد' },
  { code: 'SA', label: 'السعودية' },
  { code: 'AE', label: 'الإمارات' },
  { code: 'KW', label: 'الكويت' },
  { code: 'QA', label: 'قطر' },
  { code: 'BH', label: 'البحرين' },
  { code: 'OM', label: 'عُمان' },
  { code: 'YE', label: 'اليمن' },
  { code: 'IQ', label: 'العراق' },
  { code: 'SY', label: 'سوريا' },
  { code: 'LB', label: 'لبنان' },
  { code: 'JO', label: 'الأردن' },
  { code: 'PS', label: 'فلسطين' },
  { code: 'EG', label: 'مصر' },
  { code: 'LY', label: 'ليبيا' },
  { code: 'TN', label: 'تونس' },
  { code: 'DZ', label: 'الجزائر' },
  { code: 'MA', label: 'المغرب' },
  { code: 'SD', label: 'السودان' },
  { code: 'TR', label: 'تركيا' },
];

interface CropState {
  target: 'photo' | 'banner';
  src: string;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export default function ProfilePage() {
  const { userId: paramUserId } = useParams<{ userId?: string }>();
  const navigate = useNavigate();
  const { user: currentUser, setAuthData, token } = useAuth();
  const targetUserId = paramUserId || currentUser?.id;
  const isOwnProfile = Boolean(currentUser?.id && targetUserId === currentUser.id);

  const [profile, setProfile] = useState<any>(null);
  const [visitorsCount, setVisitorsCount] = useState(0);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [postText, setPostText] = useState('');
  const [posting, setPosting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCrop, setUploadingCrop] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [bio, setBio] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [mood, setMood] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [crop, setCrop] = useState<CropState | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!targetUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .get(`/users/${targetUserId}/file-profile`)
      .then(({ data }) => {
        const u = data.user || data;
        setProfile(u);
        setVisitorsCount(data.visitorsCount ?? 0);
        setVisitors(data.visitors || []);
        setPosts(data.posts || []);
        setBio(u.bio || '');
        setGender(u.gender || '');
        setAge(u.age ? String(u.age) : '');
        setMood(u.mood || '');
        setCountryCode(u.countryCode || '');
        setPhotoUrl(u.photoUrl || '');
        setBannerUrl(u.bannerUrl || '');
      })
      .catch(() => {
        setNotice({ text: 'تعذر تحميل بيانات الملف الشخصي', type: 'error' });
      })
      .finally(() => setLoading(false));
  }, [targetUserId]);

  const openCropper = (file: File, target: 'photo' | 'banner') => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCrop({ target, src: reader.result, zoom: 1, offsetX: 0, offsetY: 0 });
      }
    };
    reader.readAsDataURL(file);
  };

  const confirmCropAndUpload = async () => {
    if (!crop || !cropImgRef.current) return;
    setUploadingCrop(true);
    try {
      const img = cropImgRef.current;
      const outW = crop.target === 'photo' ? 400 : 800;
      const outH = crop.target === 'photo' ? 400 : 220;
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outW, outH);

      const boxW = crop.target === 'photo' ? 220 : 320;
      const boxH = crop.target === 'photo' ? 220 : 88;
      const baseScale = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
      const scale = baseScale * crop.zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const drawX = (boxW - drawW) / 2 + crop.offsetX;
      const drawY = (boxH - drawH) / 2 + crop.offsetY;

      ctx.scale(outW / boxW, outH / boxH);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const blob: Blob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9));
      const formData = new FormData();
      formData.append('file', blob, `${crop.target}.jpg`);
      const { data } = await api.post('/uploads/image', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      const uploadedUrl = `${API_BASE}/uploads/${data.imageId}`;
      if (crop.target === 'photo') setPhotoUrl(uploadedUrl);
      else setBannerUrl(uploadedUrl);
      setCrop(null);
      setNotice({ text: 'تم قص الصورة ورفعها بنجاح — اضغط حفظ التغييرات', type: 'success' });
    } catch {
      setNotice({ text: 'فشل رفع الصورة', type: 'error' });
    } finally {
      setUploadingCrop(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/users/me/profile', {
        bio: bio.trim() || undefined,
        gender: gender || undefined,
        age: age ? parseInt(age, 10) : undefined,
        mood: mood.trim() || undefined,
        countryCode: countryCode || undefined,
        photoUrl: photoUrl.trim() || undefined,
        bannerUrl: bannerUrl.trim() || undefined,
      });
      setProfile((p: any) => ({ ...p, ...data }));
      if (token && currentUser) {
        setAuthData(token, { ...currentUser, photoUrl: data.photoUrl, bannerUrl: data.bannerUrl });
      }
      setNotice({ text: 'تم حفظ شكل الملف الشخصي بنجاح ✓', type: 'success' });
      setTimeout(() => setNotice(null), 3500);
    } catch (err: any) {
      setNotice({ text: err.response?.data?.message || 'حدث خطأ أثناء الحفظ', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() || !targetUserId) return;
    setPosting(true);
    try {
      const { data } = await api.post(`/users/${targetUserId}/file-posts`, { text: postText.trim() });
      setPosts((prev) => [data, ...prev]);
      setPostText('');
    } catch {
      setNotice({ text: 'تعذر إضافة المنشور', type: 'error' });
    } finally {
      setPosting(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await api.delete(`/users/file-posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch {}
  };

  if (loading) {
    return <div className="min-h-screen bg-[#0a131f] text-white flex items-center justify-center font-bold">جاري تحميل الملف الشخصي...</div>;
  }

  if (!targetUserId || !profile) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#0a131f] text-white flex flex-col items-center justify-center gap-4 p-4">
        <p className="text-rose-400 font-bold">يرجى تسجيل الدخول بحساب يملك ملفاً شخصياً أولاً</p>
        <button onClick={() => navigate('/')} className="px-5 py-2 rounded-xl bg-[#2596be] font-bold text-sm">العودة للغرف</button>
      </div>
    );
  }

  const badgeInfo = PROFILE_BADGE_ICONS[profile.nameBadge || ''];
  const previewPhoto = resolveMediaUrl(isOwnProfile ? photoUrl || profile.photoUrl : profile.photoUrl);
  const previewBanner = resolveMediaUrl(isOwnProfile ? bannerUrl || profile.bannerUrl : profile.bannerUrl);
  const hasProfileTier = Boolean(profile.nameBadge && profile.nameBadge !== 'NONE');

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 dark:bg-[#08121e] text-slate-900 dark:text-slate-100 pb-10">
      {/* Header */}
      <header className="bg-[#2596be] text-white shadow">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/assets/profile-BLAUSJKj.png" alt="" className="w-7 h-7 object-contain" />
            <div>
              <h1 className="font-extrabold text-base leading-tight">صفحة الملف الشخصي</h1>
              <p className="text-[11px] text-white/85">تخصيص المظهر والصور والمنشورات</p>
            </div>
          </div>
          <button
            onClick={() => navigate(-1)}
            className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        {/* Cover & Avatar Hero */}
        <div className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg">
          <div
            className="relative h-44 sm:h-52 bg-gradient-to-l from-[#1c7da0] via-[#2596be] to-slate-900 bg-cover bg-center"
            style={previewBanner ? { backgroundImage: `url(${previewBanner})` } : undefined}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            {isOwnProfile && hasProfileTier && (
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-bold flex items-center gap-1.5 border border-white/20"
              >
                <Camera className="w-4 h-4" />
                <span>تغيير صورة الغلاف (البانر)</span>
              </button>
            )}

            <div className="absolute bottom-4 right-5 flex items-end gap-4">
              <div className="relative">
                {previewPhoto ? (
                  <img
                    src={previewPhoto}
                    alt=""
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-4 border-white dark:border-slate-900 shadow-xl bg-slate-800"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 border-white dark:border-slate-900 bg-slate-800 flex items-center justify-center shadow-xl">
                    {renderAvatar(profile.avatarIndex ?? 0, 'w-16 h-16')}
                  </div>
                )}
                {isOwnProfile && hasProfileTier && (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="absolute -bottom-2 -left-2 p-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black shadow-lg border-2 border-white"
                    title="تغيير صورة الملف"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="pb-1 text-white">
                <div className="flex items-center gap-2 flex-wrap">
                  {badgeInfo && <img src={badgeInfo.icon} alt="" className="w-6 h-6 object-contain drop-shadow" />}
                  <h2 className="text-xl sm:text-2xl font-extrabold">{profile.displayName || profile.username}</h2>
                  {countryCode && (
                    <img src={getFlagUrl(countryCode)} alt={countryCode} className="w-6 h-4 object-cover rounded shadow" />
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-white/85 mt-1">
                  <span>@{profile.username}</span>
                  {badgeInfo && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/90 text-black font-bold">{badgeInfo.label}</span>
                  )}
                  <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {visitorsCount} زيارة</span>
                </div>
              </div>
            </div>
          </div>

          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) openCropper(f, 'photo'); e.target.value = ''; }} />
          <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) openCropper(f, 'banner'); e.target.value = ''; }} />

          {/* Live Room Card Preview */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-bold text-slate-500 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>معاينة شكلك داخل قائمة أعضاء الغرفة:</span>
            </p>
            <div
              className="max-w-sm rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden h-[52px] px-3 flex items-center gap-2.5 bg-white dark:bg-slate-900"
              style={{
                borderRight: '4px solid #d97706',
                ...(hasProfileTier && previewBanner
                  ? { backgroundImage: `linear-gradient(to left, rgba(255,255,255,0.92), rgba(255,255,255,0.5)), url(${previewBanner})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : {}),
              }}
            >
              {previewPhoto ? (
                <img src={previewPhoto} alt="" className="w-10 h-10 object-cover rounded border border-black/20 shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded border border-black/20 bg-slate-100 flex items-center justify-center shrink-0">
                  {renderAvatar(profile.avatarIndex ?? 0, 'w-8 h-8')}
                </div>
              )}
              <div className="min-w-0 flex-1 text-slate-900">
                <div className="flex items-center gap-1.5">
                  {badgeInfo && <img src={badgeInfo.icon} alt="" className="w-4 h-4 object-contain" />}
                  <span className="font-bold text-sm truncate">{profile.displayName || profile.username}</span>
                </div>
                <p className="text-[11px] text-slate-600 truncate">{mood || bio || 'عضو مميز في SEEChat'}</p>
              </div>
              {countryCode && <img src={getFlagUrl(countryCode)} alt="" className="w-4 h-3 rounded-sm shrink-0" />}
            </div>
          </div>
        </div>

        {notice && (
          <div className={`p-3 rounded-xl border text-sm font-bold ${notice.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' : 'bg-rose-500/10 border-rose-500/30 text-rose-500'}`}>
            {notice.text}
          </div>
        )}

        {/* Cropper Modal */}
        {crop && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-700">
              <p className="font-bold text-sm">حدد موضع وحجم الصورة قبل الحفظ</p>
              <div
                className="mx-auto overflow-hidden border-2 border-[#2596be] bg-slate-950 rounded-xl relative"
                style={{ width: crop.target === 'photo' ? 220 : 320, height: crop.target === 'photo' ? 220 : 88 }}
              >
                <img
                  ref={cropImgRef}
                  src={crop.src}
                  alt=""
                  className="w-full h-full object-cover select-none pointer-events-none"
                  style={{ transform: `translate(${crop.offsetX}px, ${crop.offsetY}px) scale(${crop.zoom})` }}
                />
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between gap-2"><span>تكبير</span><input type="range" min={1} max={3} step={0.05} value={crop.zoom} onChange={(e) => setCrop({ ...crop, zoom: Number(e.target.value) })} className="flex-1" /></label>
                <label className="flex items-center justify-between gap-2"><span>يمين/يسار</span><input type="range" min={-120} max={120} step={2} value={crop.offsetX} onChange={(e) => setCrop({ ...crop, offsetX: Number(e.target.value) })} className="flex-1" /></label>
                <label className="flex items-center justify-between gap-2"><span>أعلى/أسفل</span><input type="range" min={-120} max={120} step={2} value={crop.offsetY} onChange={(e) => setCrop({ ...crop, offsetY: Number(e.target.value) })} className="flex-1" /></label>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={uploadingCrop} onClick={confirmCropAndUpload} className="flex-1 h-10 bg-emerald-600 text-white rounded-xl font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" /><span>{uploadingCrop ? 'جاري الرفع...' : 'تأكيد وقص'}</span>
                </button>
                <button type="button" onClick={() => setCrop(null)} className="px-4 h-10 bg-slate-200 dark:bg-slate-800 rounded-xl font-bold text-sm">إلغاء</button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Edit Form */}
          <div className="lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h3 className="font-bold text-base mb-4">تفاصيل الملف</h3>
            {isOwnProfile ? (
              <form onSubmit={handleSave} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">الاسم الثابت (من الإدارة)</label>
                  <input type="text" value={profile.displayName || profile.username} disabled className="w-full h-9 px-3 rounded-lg border bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed" />
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة / المزاج</label>
                  <input type="text" value={mood} onChange={(e) => setMood(e.target.value)} maxLength={60} placeholder="مثال: رايق ☕" className="w-full h-9 px-3 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">الجنس</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full h-9 px-2 rounded-lg border dark:bg-slate-800 dark:border-slate-700">
                      <option value="">غير محدد</option>
                      <option value="ذكر">ذكر</option>
                      <option value="أنثى">أنثى</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">العمر</label>
                    <input type="number" min={13} max={99} value={age} onChange={(e) => setAge(e.target.value)} className="w-full h-9 px-3 rounded-lg border dark:bg-slate-800 dark:border-slate-700" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1">الدولة</label>
                  <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="w-full h-9 px-2 rounded-lg border dark:bg-slate-800 dark:border-slate-700">
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">نبذة عنك</label>
                  <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={250} className="w-full p-2.5 rounded-lg border dark:bg-slate-800 dark:border-slate-700 resize-none" />
                </div>
                <button type="submit" disabled={saving} className="w-full h-10 rounded-xl bg-[#2596be] hover:bg-[#1e7da0] text-white font-bold text-sm">
                  {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-sm">
                <p><strong>الحالة:</strong> {profile.mood || '—'}</p>
                <p><strong>الجنس:</strong> {profile.gender || '—'}</p>
                <p><strong>العمر:</strong> {profile.age || '—'}</p>
                <p><strong>النبذة:</strong> {profile.bio || '—'}</p>
              </div>
            )}

            {visitors.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h4 className="font-bold text-xs text-slate-500 mb-2">آخر الزوار ({visitorsCount})</h4>
                <div className="flex flex-wrap gap-1.5">
                  {visitors.slice(0, 8).map((v: any) => (
                    <span key={v.id} className="px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                      {v.visitor?.displayName || v.visitor?.username || 'زائر'}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Posts Wall */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-[#2596be]" />
              <span>حائط المنشورات ({posts.length})</span>
            </h3>
            {currentUser && (
              <form onSubmit={handleAddPost} className="flex gap-2">
                <input
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="اكتب منشوراً أو إهداءً على الملف..."
                  className="flex-1 h-10 px-3 rounded-xl border dark:bg-slate-800 dark:border-slate-700 text-sm"
                />
                <button type="submit" disabled={posting} className="px-5 h-10 rounded-xl bg-[#2596be] text-white font-bold text-xs">نشر</button>
              </form>
            )}
            <div className="space-y-2.5">
              {posts.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">لا توجد منشورات بعد</p>
              ) : (
                posts.map((post: any) => (
                  <div key={post.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-xs text-[#2596be]">{post.author?.displayName || post.author?.username || 'عضو'}</p>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{post.text}</p>
                      <span className="text-[10px] text-slate-400">{new Date(post.createdAt).toLocaleString('ar-u-nu-latn')}</span>
                    </div>
                    {(isOwnProfile || post.authorId === currentUser?.id) && (
                      <button type="button" onClick={() => handleDeletePost(post.id)} className="text-rose-500 p-1 hover:bg-rose-500/10 rounded">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
