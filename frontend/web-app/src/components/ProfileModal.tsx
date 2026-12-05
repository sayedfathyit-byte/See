import { useState, useEffect, useRef } from 'react';
import { X, Camera, Upload, Check, Eye, MessageSquarePlus, Sparkles, Trash2, ThumbsUp, Image as ImageIcon, UserPlus, UserCheck, Clock, Gift } from 'lucide-react';
import { api, API_BASE } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PROFILE_BADGE_ICONS, renderAvatar } from './AvatarPickerModal';
import { getFlagUrl } from '../data/flags';
import { GiftAnimatedIcon } from './gifts/GiftAnimatedIcon';

const API_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');
function resolveMediaUrl(url?: string) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

interface ProfileModalProps {
  userId: string;
  roomId?: string;
  onClose: () => void;
  onProfileUpdated?: () => void;
}

const COUNTRIES = [
  { code: '', label: 'غير محدد' },
  { code: 'SA', label: 'السعودية 🇸🇦' },
  { code: 'AE', label: 'الإمارات 🇦🇪' },
  { code: 'KW', label: 'الكويت 🇰🇼' },
  { code: 'QA', label: 'قطر 🇶🇦' },
  { code: 'BH', label: 'البحرين 🇧🇭' },
  { code: 'OM', label: 'عُمان 🇴🇲' },
  { code: 'YE', label: 'اليمن 🇾🇪' },
  { code: 'IQ', label: 'العراق 🇮🇶' },
  { code: 'SY', label: 'سوريا 🇸🇾' },
  { code: 'LB', label: 'لبنان 🇱🇧' },
  { code: 'JO', label: 'الأردن 🇯🇴' },
  { code: 'PS', label: 'فلسطين 🇵🇸' },
  { code: 'EG', label: 'مصر 🇪🇬' },
  { code: 'LY', label: 'ليبيا 🇱🇾' },
  { code: 'TN', label: 'تونس 🇹🇳' },
  { code: 'DZ', label: 'الجزائر 🇩🇿' },
  { code: 'MA', label: 'المغرب 🇲🇦' },
  { code: 'SD', label: 'السودان 🇸🇩' },
  { code: 'TR', label: 'تركيا 🇹🇷' },
];

interface CropState {
  target: 'photo' | 'banner';
  src: string;
  imgW: number;
  imgH: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export function ProfileModal({ userId, roomId, onClose, onProfileUpdated }: ProfileModalProps) {
  const { user: currentUser } = useAuth();
  const isOwnProfile = userId === currentUser?.id;
  const hasOwnFileProfile = Boolean(currentUser?.nameBadge && currentUser.nameBadge !== 'NONE');

  const [profile, setProfile] = useState<any>(null);
  const [visitorsCount, setVisitorsCount] = useState(0);
  const [giftStats, setGiftStats] = useState<{
    receivedTotal: number;
    sentTotal: number;
    receivedGifts: Array<{ giftId: string; nameAr: string; iconUrl?: string | null; lottieUrl?: string | null; count: number }>;
  }>({ receivedTotal: 0, sentTotal: 0, receivedGifts: [] });
  const [photos, setPhotos] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [postText, setPostText] = useState('');
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
  const [posting, setPosting] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingCrop, setUploadingCrop] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [mood, setMood] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [friendStatus, setFriendStatus] = useState<string>('NOT_ELIGIBLE');
  const [friendRequestId, setFriendRequestId] = useState<string | undefined>(undefined);
  const [friendBusy, setFriendBusy] = useState(false);

  const [crop, setCrop] = useState<CropState | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const q = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
        const { data: fp } = await api.get(`/users/${userId}/file-profile${q}`);
        const data = fp.user;
        setProfile(data);
        setVisitorsCount(fp.visitorsCount || 0);
        setGiftStats(fp.giftStats || { receivedTotal: 0, sentTotal: 0, receivedGifts: [] });
        setPhotos(fp.photos || []);
        setPosts(fp.posts || []);
        if (isOwnProfile) {
          setDisplayName(data.displayName || '');
          setBio(data.bio || '');
          setGender(data.gender || '');
          setAge(data.age ? String(data.age) : '');
          setMood(data.mood || '');
          setCountryCode(data.countryCode || '');
          setPhotoUrl(data.photoUrl || '');
          setBannerUrl(data.bannerUrl || '');
        } else {
          api.get(`/friends/status/${userId}`).then(({ data: fs }) => {
            setFriendStatus(fs.status || 'NOT_ELIGIBLE');
            setFriendRequestId(fs.requestId);
          }).catch(() => {});
        }
      } catch {
        setNotice({ text: 'تعذر تحميل الملف الشخصي', type: 'error' });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId, isOwnProfile, roomId]);

  const openCropper = (file: File, target: 'photo' | 'banner') => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        setCrop({ target, src, imgW: img.naturalWidth, imgH: img.naturalHeight, zoom: 1, offsetX: 0, offsetY: 0 });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const confirmCropAndUpload = async () => {
    if (!crop) return;
    setUploadingCrop(true);
    try {
      const boxW = crop.target === 'photo' ? 200 : 300;
      const boxH = crop.target === 'photo' ? 200 : 100;
      const outW = crop.target === 'photo' ? 400 : 900;
      const outH = crop.target === 'photo' ? 400 : 300;

      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = rej;
        img.src = crop.src;
      });

      const baseScale = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
      const scale = baseScale * crop.zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const drawX = (boxW - drawW) / 2 + crop.offsetX;
      const drawY = (boxH - drawH) / 2 + crop.offsetY;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d')!;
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
      setNotice({ text: 'تم قص الصورة ورفعها بنجاح — اضغط حفظ', type: 'success' });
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
      await api.put('/users/me/profile', {
        bio: bio.trim() || undefined,
        gender: gender || undefined,
        age: age ? parseInt(age, 10) : undefined,
        mood: mood.trim() || undefined,
        countryCode: countryCode || undefined,
        photoUrl: photoUrl.trim() || undefined,
        bannerUrl: bannerUrl.trim() || undefined,
      });
      setNotice({ text: 'تم حفظ الملف الشخصي بنجاح ✓', type: 'success' });
      onProfileUpdated?.();
      setTimeout(() => setNotice(null), 3000);
    } catch (err: any) {
      setNotice({ text: err.response?.data?.message || 'حدث خطأ أثناء الحفظ', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const tierGradient: Record<string, string> = {
    ROYAL: 'from-amber-600 via-amber-500 to-slate-900',
    GOLD: 'from-yellow-600 via-amber-600 to-slate-900',
    SILVER: 'from-slate-500 via-slate-600 to-slate-900',
    NONE: 'from-[#1c7da0] via-[#2596be] to-slate-900',
  };
  const activeBanner = resolveMediaUrl(isOwnProfile ? bannerUrl || profile?.bannerUrl : profile?.bannerUrl);
  const activePhoto = resolveMediaUrl(isOwnProfile ? photoUrl || profile?.photoUrl : profile?.photoUrl);
  const badge = profile?.nameBadge && profile.nameBadge !== 'NONE' ? PROFILE_BADGE_ICONS[profile.nameBadge] : null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-16 text-center text-sm font-bold text-slate-500">جاري تحميل الملف الشخصي...</div>
          ) : crop ? (
            <div className="p-4 space-y-3 text-xs">
              <h4 className="font-bold text-center">اسحب الصورة لتحديد الجزء المطلوب</h4>
              <div className="flex justify-center">
                <div
                  className="relative overflow-hidden border-2 border-[#2596be] bg-slate-900 cursor-move touch-none select-none"
                  style={{ width: crop.target === 'photo' ? 200 : 300, height: crop.target === 'photo' ? 200 : 100 }}
                  onPointerDown={(e) => {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    dragRef.current = { x: e.clientX, y: e.clientY, ox: crop.offsetX, oy: crop.offsetY };
                  }}
                  onPointerMove={(e) => {
                    if (!dragRef.current) return;
                    setCrop((c) => (c ? { ...c, offsetX: dragRef.current!.ox + (e.clientX - dragRef.current!.x), offsetY: dragRef.current!.oy + (e.clientY - dragRef.current!.y) } : c));
                  }}
                  onPointerUp={() => { dragRef.current = null; }}
                >
                  {(() => {
                    const boxW = crop.target === 'photo' ? 200 : 300;
                    const boxH = crop.target === 'photo' ? 200 : 100;
                    const scale = Math.max(boxW / crop.imgW, boxH / crop.imgH) * crop.zoom;
                    const w = crop.imgW * scale;
                    const h = crop.imgH * scale;
                    return <img src={crop.src} alt="" draggable={false} style={{ position: 'absolute', width: w, height: h, left: (boxW - w) / 2 + crop.offsetX, top: (boxH - h) / 2 + crop.offsetY, maxWidth: 'none' }} />;
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">تكبير:</span>
                <input type="range" min={1} max={3} step={0.05} value={crop.zoom} onChange={(e) => setCrop({ ...crop, zoom: parseFloat(e.target.value) })} className="flex-1 accent-[#2596be]" />
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={uploadingCrop} onClick={confirmCropAndUpload} className="flex-1 h-9 bg-emerald-600 text-white rounded font-bold flex items-center justify-center gap-1">
                  <Check className="w-4 h-4" />
                  <span>{uploadingCrop ? 'جاري الرفع...' : 'تأكيد وقص الصورة'}</span>
                </button>
                <button type="button" onClick={() => setCrop(null)} className="px-4 h-9 bg-slate-200 dark:bg-slate-700 rounded font-bold">إلغاء</button>
              </div>
            </div>
          ) : (
            <>
              {/* Hero Cover & Avatar */}
              <div
                className={`relative h-40 sm:h-48 bg-gradient-to-l ${tierGradient[profile?.nameBadge || 'NONE'] || tierGradient.NONE} bg-cover bg-center`}
                style={activeBanner ? { backgroundImage: `url(${activeBanner})` } : undefined}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
                <button
                  type="button"
                  onClick={onClose}
                  className="absolute top-3 left-3 p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/20"
                  title="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="absolute bottom-4 right-5 left-5 flex items-end justify-between gap-4">
                  <div className="flex items-end gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      {activePhoto ? (
                        <img
                          src={activePhoto}
                          alt=""
                          className={`rounded-2xl border-4 border-white dark:border-slate-900 object-cover shadow-xl bg-slate-800 ${
                            profile?.nameBadge === 'ROYAL' ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20 sm:w-24 sm:h-24'
                          }`}
                        />
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white dark:border-slate-900 bg-slate-800 flex items-center justify-center shadow-xl overflow-hidden">
                          {renderAvatar(profile?.avatarIndex ?? 0, 'w-14 h-14')}
                        </div>
                      )}
                      {badge && (
                        <span className="absolute -bottom-2 -right-2 text-[10px] bg-amber-400 text-black rounded-full px-2 py-0.5 font-bold flex items-center gap-1 shadow-md border border-white">
                          <img src={badge.icon} alt="" className="w-3.5 h-3.5 object-contain" />
                          <span>{badge.label}</span>
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 pb-1 text-white">
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-lg sm:text-xl truncate">{profile?.displayName || profile?.username}</h3>
                        {profile?.countryCode && getFlagUrl(profile.countryCode) && (
                          <img src={getFlagUrl(profile.countryCode)} alt="" className="w-5 h-3.5 rounded-sm object-cover shadow shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-white/80">@{profile?.username}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-white/90 pb-1 shrink-0">
                    {!isOwnProfile && friendStatus !== 'NOT_ELIGIBLE' && friendStatus !== 'SELF' && (
                      <div className="flex items-center gap-1">
                        {friendStatus === 'NONE' && (
                          <button
                            type="button"
                            disabled={friendBusy}
                            onClick={async () => {
                              setFriendBusy(true);
                              try {
                                const { data: r } = await api.post(`/friends/request/${userId}`);
                                setFriendStatus(r.status);
                                setFriendRequestId(r.request?.id);
                              } finally { setFriendBusy(false); }
                            }}
                            className="px-3 py-1 rounded-full bg-sky-500 hover:bg-sky-400 text-white font-bold flex items-center gap-1 shadow"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>إضافة صديق</span>
                          </button>
                        )}
                        {friendStatus === 'PENDING_SENT' && (
                          <button
                            type="button"
                            disabled={friendBusy}
                            onClick={async () => {
                              setFriendBusy(true);
                              try {
                                await api.delete(`/friends/${userId}`);
                                setFriendStatus('NONE');
                              } finally { setFriendBusy(false); }
                            }}
                            className="px-3 py-1 rounded-full bg-amber-500/80 hover:bg-amber-500 text-white font-bold flex items-center gap-1 shadow"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>إلغاء الطلب</span>
                          </button>
                        )}
                        {friendStatus === 'PENDING_RECEIVED' && friendRequestId && (
                          <>
                            <button
                              type="button"
                              disabled={friendBusy}
                              onClick={async () => {
                                setFriendBusy(true);
                                try {
                                  await api.post(`/friends/respond/${friendRequestId}`, { action: 'ACCEPT' });
                                  setFriendStatus('ACCEPTED');
                                } finally { setFriendBusy(false); }
                              }}
                              className="px-3 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white font-bold flex items-center gap-1 shadow"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>قبول الصداقة</span>
                            </button>
                            <button
                              type="button"
                              disabled={friendBusy}
                              onClick={async () => {
                                setFriendBusy(true);
                                try {
                                  await api.post(`/friends/respond/${friendRequestId}`, { action: 'REJECT' });
                                  setFriendStatus('NONE');
                                } finally { setFriendBusy(false); }
                              }}
                              className="px-2.5 py-1 rounded-full bg-rose-600/80 hover:bg-rose-600 text-white font-bold shadow"
                            >
                              رفض
                            </button>
                          </>
                        )}
                        {friendStatus === 'ACCEPTED' && (
                          <button
                            type="button"
                            disabled={friendBusy}
                            onClick={async () => {
                              if (!confirm('إزالة من الأصدقاء؟')) return;
                              setFriendBusy(true);
                              try {
                                await api.delete(`/friends/${userId}`);
                                setFriendStatus('NONE');
                              } finally { setFriendBusy(false); }
                            }}
                            className="px-3 py-1 rounded-full bg-emerald-600/85 hover:bg-rose-600 text-white font-bold flex items-center gap-1 shadow"
                            title="صديق — اضغط للإزالة"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>صديق</span>
                          </button>
                        )}
                      </div>
                    )}
                    <span className="hidden sm:flex px-2.5 py-1 rounded-full bg-black/45 border border-white/15 items-center gap-1 font-bold">
                      <Eye className="w-3.5 h-3.5 text-amber-300" /> {visitorsCount}
                    </span>
                    <span className="hidden sm:flex px-2.5 py-1 rounded-full bg-black/45 border border-white/15 items-center gap-1 font-bold">
                      <MessageSquarePlus className="w-3.5 h-3.5 text-sky-300" /> {posts.length}
                    </span>
                  </div>
                </div>
              </div>

              {notice && (
                <div className={`mx-5 mt-3 px-3 py-2 rounded-lg text-xs font-bold ${notice.type === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                  {notice.text}
                </div>
              )}

              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="md:col-span-2 space-y-3">
                  {isOwnProfile ? (
                    <form onSubmit={handleSave} className="space-y-3 text-xs bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      {((profile?.nameBadge && profile.nameBadge !== 'NONE') || photoUrl) && (
                        <div className="space-y-2 p-2.5 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                          <label className="block font-bold"><Camera className="w-3.5 h-3.5 inline ml-1" /> رفع صورة الملف والبانر</label>
                          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) openCropper(f, 'photo'); e.target.value = ''; }} />
                          <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) openCropper(f, 'banner'); e.target.value = ''; }} />
                          <div className="grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => photoInputRef.current?.click()} className="h-8 px-2 rounded-lg bg-[#2596be] text-white font-bold flex items-center justify-center gap-1"><Upload className="w-3.5 h-3.5" /><span>صورة الملف</span></button>
                            <button type="button" onClick={() => bannerInputRef.current?.click()} className="h-8 px-2 rounded-lg bg-amber-500 text-black font-bold flex items-center justify-center gap-1"><Upload className="w-3.5 h-3.5" /><span>خلفية البانر</span></button>
                          </div>
                          {bannerUrl && <img src={resolveMediaUrl(bannerUrl)} alt="" className="w-full h-12 rounded border object-cover" />}
                        </div>
                      )}

                      <div>
                        <label className="block font-bold mb-1">الاسم المعروض <span className="text-[10px] text-amber-600">(ثابت — من الإدارة)</span></label>
                        <input type="text" value={displayName} readOnly disabled className="w-full h-8 px-2.5 rounded-lg border bg-slate-200 dark:bg-slate-800/60 text-slate-500 cursor-not-allowed" />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">النبذة التعريفية</label>
                        <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} className="w-full px-2.5 py-1.5 rounded-lg border bg-white dark:bg-slate-800 resize-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select value={gender} onChange={(e) => setGender(e.target.value)} className="h-8 px-2 rounded-lg border bg-white dark:bg-slate-800">
                          <option value="">الجنس</option><option value="male">ذكر</option><option value="female">أنثى</option>
                        </select>
                        <input type="number" value={age} onChange={(e) => setAge(e.target.value)} placeholder="العمر" min={1} max={99} className="h-8 px-2.5 rounded-lg border bg-white dark:bg-slate-800" />
                      </div>
                      <input type="text" value={mood} onChange={(e) => setMood(e.target.value)} placeholder="الحالة / المزاج" maxLength={80} className="w-full h-8 px-2.5 rounded-lg border bg-white dark:bg-slate-800" />
                      <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="w-full h-8 px-2 rounded-lg border bg-white dark:bg-slate-800">
                        {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                      </select>
                      <button type="submit" disabled={saving} className="w-full h-9 bg-[#2596be] hover:bg-[#1e7da0] text-white rounded-lg font-bold">{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</button>
                    </form>
                  ) : (
                    <div className="space-y-3 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                      <h4 className="font-bold text-sm flex items-center gap-1.5 text-[#2596be]">
                        <Sparkles className="w-4 h-4" />
                        <span>معلومات العضو</span>
                      </h4>
                      {profile?.mood && (
                        <p className="italic text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900/60 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                          "{profile.mood}"
                        </p>
                      )}
                      {profile?.bio && <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">{profile.bio}</p>}
                      <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                        {profile?.gender && <p><strong>الجنس:</strong> {profile.gender === 'male' ? 'ذكر' : 'أنثى'}</p>}
                        {profile?.age && <p><strong>العمر:</strong> {profile.age} سنة</p>}
                        {profile?.countryCode && <p><strong>البلد:</strong> {COUNTRIES.find((c) => c.code === profile.countryCode)?.label || profile.countryCode}</p>}
                        {!profile?.bio && !profile?.mood && !profile?.gender && !profile?.age && !profile?.countryCode && (
                          <p className="text-slate-400">لم يضف العضو تفاصيل إضافية بعد.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* عداد الزوار */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5"><Eye className="w-4 h-4 text-[#2596be]" /> عدد زوار الملف</span>
                    <span className="px-3 py-1 rounded-full bg-[#2596be]/15 text-[#2596be] text-sm">{visitorsCount}</span>
                  </div>

                  {/* إحصائيات وتفاصيل الهدايا */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5">
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5 text-amber-500">
                        <Gift className="w-4 h-4" /> الهدايا في الملف
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 p-2 text-center">
                        <div className="text-[11px] text-slate-400">هدايا مستلمة</div>
                        <div className="text-base font-extrabold text-emerald-500">{giftStats.receivedTotal}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 p-2 text-center">
                        <div className="text-[11px] text-slate-400">هدايا مرسلة</div>
                        <div className="text-base font-extrabold text-amber-500">{giftStats.sentTotal}</div>
                      </div>
                    </div>
                    {giftStats.receivedGifts.length === 0 ? (
                      <p className="text-[11px] text-slate-400">لم يستلم هدايا بعد.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {giftStats.receivedGifts.map((g) => (
                          <div
                            key={g.giftId}
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-amber-500/25 shadow-sm"
                            title={`${g.nameAr}: ${g.count}`}
                          >
                            <GiftAnimatedIcon icon={g.iconUrl} lottieUrl={g.lottieUrl} size={20} alt={g.nameAr} />
                            <span className="font-bold text-[11px]">{g.nameAr}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-500 font-extrabold text-[10px]">
                              {g.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* صور صاحب الملف */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 text-xs space-y-2.5">
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5"><ImageIcon className="w-4 h-4 text-[#2596be]" /> صور الملف ({photos.length})</span>
                      {isOwnProfile && profile?.nameBadge && profile.nameBadge !== 'NONE' && (
                        <>
                          <input
                            ref={galleryInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              const fd = new FormData();
                              fd.append('file', f);
                              try {
                                const { data: up } = await api.post('/uploads/image', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                const { data: saved } = await api.post('/users/me/photos', { url: up.url });
                                setPhotos((prev) => [saved, ...prev]);
                              } catch {
                                setNotice({ text: 'فشل رفع الصورة', type: 'error' });
                              }
                            }}
                          />
                          <button type="button" onClick={() => galleryInputRef.current?.click()} className="px-2.5 py-1 rounded-lg bg-[#2596be] text-white text-[11px] font-bold">
                            + رفع صورة
                          </button>
                        </>
                      )}
                    </div>
                    {photos.length === 0 ? (
                      <p className="text-slate-400 text-[11px]">لا توجد صور مرفوعة بعد</p>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5">
                        {photos.map((ph) => (
                          <div key={ph.id} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 aspect-square bg-slate-900">
                            <img src={resolveMediaUrl(ph.url)} alt="" className="w-full h-full object-cover" />
                            {isOwnProfile && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.delete(`/users/me/photos/${ph.id}`);
                                  setPhotos((prev) => prev.filter((x) => x.id !== ph.id));
                                }}
                                className="absolute top-1 left-1 p-1 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* حائط المنشورات */}
                <div className="md:col-span-3 flex flex-col bg-slate-50 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-800 text-xs space-y-3">
                  <div className="font-bold text-sm flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><MessageSquarePlus className="w-4 h-4 text-[#2596be]" /> منشورات صاحب الملف</span>
                    <span className="text-xs text-slate-400">({posts.length})</span>
                  </div>
                  {isOwnProfile && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={postText}
                        onChange={(e) => setPostText(e.target.value)}
                        maxLength={500}
                        placeholder="اكتب منشوراً جديداً في ملفك..."
                        className="flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-900 dark:border-slate-700"
                      />
                      <button
                        type="button"
                        disabled={posting || !postText.trim()}
                        onClick={async () => {
                          setPosting(true);
                          try {
                            const { data: created } = await api.post(`/users/${userId}/file-posts`, { text: postText.trim() });
                            setPosts((prev) => [created, ...prev]);
                            setPostText('');
                          } finally {
                            setPosting(false);
                          }
                        }}
                        className="px-4 h-9 rounded-lg bg-[#2596be] hover:bg-[#1e7da0] text-white font-bold disabled:opacity-50"
                      >
                        نشر
                      </button>
                    </div>
                  )}
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                    {posts.length === 0 ? (
                      <p className="text-center text-slate-400 py-8">لا توجد منشورات بعد</p>
                    ) : (
                      posts.map((post: any) => (
                        <div key={post.id} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#2596be]">{post.author?.displayName || post.author?.username}</span>
                                <span className="text-[10px] text-slate-400">{new Date(post.createdAt).toLocaleString('ar-u-nu-latn', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'numeric' })}</span>
                              </div>
                              <p className="whitespace-pre-line break-words mt-1 leading-relaxed">{post.text}</p>
                            </div>
                            {(isOwnProfile || currentUser?.globalRole === 'SUPER_ADMIN') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.delete(`/users/file-posts/${post.id}`);
                                  setPosts((prev) => prev.filter((x) => x.id !== post.id));
                                }}
                                className="text-rose-500 p-1 hover:bg-rose-500/10 rounded"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={async () => {
                                const { data: res } = await api.post(`/users/file-posts/${post.id}/like`);
                                setPosts((prev) =>
                                  prev.map((x) => (x.id === post.id ? { ...x, likedByMe: res.liked, likesCount: res.likesCount } : x)),
                                );
                              }}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                                post.likedByMe ? 'bg-[#2596be] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-[#2596be]/15'
                              }`}
                            >
                              <ThumbsUp className="w-3 h-3" />
                              <span>إعجاب ({post.likesCount ?? 0})</span>
                            </button>
                            <span className="text-[11px] text-slate-400">التعليقات ({post.comments?.length ?? 0})</span>
                          </div>

                          {(post.comments?.length > 0 || hasOwnFileProfile) && (
                            <div className="space-y-1.5 pt-1">
                              {(post.comments || []).map((c: any) => (
                                <div key={c.id} className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex items-start justify-between gap-2 text-[11px]">
                                  <div>
                                    <span className="font-bold text-amber-600 dark:text-amber-400">{c.author?.displayName || c.author?.username}: </span>
                                    <span>{c.text}</span>
                                  </div>
                                  {(c.authorId === currentUser?.id || isOwnProfile) && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await api.delete(`/users/file-comments/${c.id}`);
                                        setPosts((prev) =>
                                          prev.map((x) =>
                                            x.id === post.id ? { ...x, comments: (x.comments || []).filter((cm: any) => cm.id !== c.id) } : x,
                                          ),
                                        );
                                      }}
                                      className="text-rose-500 text-[10px]"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              ))}
                              {hasOwnFileProfile && (
                                <div className="flex gap-1.5 pt-1">
                                  <input
                                    type="text"
                                    value={commentTexts[post.id] || ''}
                                    onChange={(e) => setCommentTexts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                                    placeholder="اكتب تعليقاً (لأصحاب الملفات فقط)..."
                                    className="flex-1 h-7 px-2.5 rounded-lg border bg-slate-50 dark:bg-slate-800 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const txt = (commentTexts[post.id] || '').trim();
                                      if (!txt) return;
                                      const { data: cm } = await api.post(`/users/file-posts/${post.id}/comments`, { text: txt });
                                      setPosts((prev) =>
                                        prev.map((x) => (x.id === post.id ? { ...x, comments: [...(x.comments || []), cm] } : x)),
                                      );
                                      setCommentTexts((prev) => ({ ...prev, [post.id]: '' }));
                                    }}
                                    className="px-3 h-7 rounded-lg bg-amber-500 text-black font-bold text-[11px]"
                                  >
                                    تعليق
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
