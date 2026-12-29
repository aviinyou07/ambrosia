"use client";
import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Upload,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  X,
  Info,
} from 'lucide-react';
import {
  getAdminSections,
  upsertAdminSection,
  getAdminFaqs,
  createAdminFaq,
  updateAdminFaq,
  deleteAdminFaq,
  getAdminBlogs,
  createAdminBlog,
  updateAdminBlog,
  deleteAdminBlog,
  getAdminProducts,
  uploadMediaFile,
  resolveAssetUrl,
} from '@/lib/apis';

type CmsSection = {
  key: string;
  title: string | null;
  data: Record<string, any>;
  is_active: boolean;
};

type FaqItem = {
  id: string;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
};

type BlogItem = {
  id: string;
  title: string;
  slug: string;
  category?: string | null;
  excerpt?: string | null;
  content?: string | null;
  image_url?: string | null;
  read_time?: string | null;
  is_active: boolean;
};

const SECTION_META: Array<{ key: string; label: string; title: string; description: string }> = [
  { key: 'brand', label: 'Brand & Socials', title: 'Brand & Identity', description: 'Header logo name, footer about copy, customer care email, social links.' },
  { key: 'navigation', label: 'Navigation Menu', title: 'Navigation Menu', description: 'Top header links before/after categories (New Arrivals, Bestsellers, Return, Sale, or custom links).' },
  { key: 'announcement', label: 'Announcement Bar', title: 'Announcement Bar', description: 'Top bar message and promo link.' },
  { key: 'popular_searches', label: 'Popular Search Terms', title: 'Popular Search Terms', description: 'Suggested search pills shown in Search drawer & page.' },
  { key: 'hero', label: 'Hero Banner', title: 'Hero Banner', description: 'Full-width top homepage banner image, headline, subtitle, CTA.' },
  { key: 'everyday_essentials', label: 'Everyday Essentials', title: 'Everyday Essentials Banner', description: 'Full-width typographic collection callout under Hero.' },
  { key: 'shop_by_price', label: 'Shop By Price', title: 'Shop By Price', description: '4 overlapping price-bracket cards (back & front R2 images).' },
  { key: 'featured_banners', label: 'Featured Category Banners', title: 'Featured Category Banners', description: 'Side-by-side 2 editorial collection cards.' },
  { key: 'testimonials', label: 'Customer Editorial', title: 'Customer Editorial', description: 'Overlapping 2-image section + festive editorial story.' },
  { key: 'influencer_picks', label: 'Influencer Picks', title: 'Influencer Picks', description: '4-column styled lookbook cards.' },
  { key: 'press_feature', label: 'Press / Vogue Feature', title: 'Press & Editorial Feature', description: 'Scrolling marquee + featured magazine spotlight.' },
  { key: 'about_page', label: 'About Page', title: 'About Page Content', description: 'Brand heritage story and studio photo at /about.' },
  { key: 'contact_info', label: 'Contact Page Info', title: 'Contact Concierge Info', description: 'Atelier address, concierge hours, and contact email at /contact.' },
  { key: 'shipping_policy', label: 'Shipping Policy', title: 'Shipping & Delivery Policy', description: 'Legal/customer info sections at /shipping-policy.' },
  { key: 'returns_policy', label: 'Cancellation & Refund Policy', title: 'Cancellation & Refund Policy', description: 'Cancellation, return & refund policy at /cancellation-refund-policy & /returns-policy.' },
  { key: 'terms_policy', label: 'Terms & Conditions', title: 'Terms & Conditions', description: 'Terms & Conditions at /terms-and-conditions & /terms.' },
  { key: 'privacy_policy', label: 'Privacy Policy', title: 'Privacy Policy', description: 'Privacy Policy at /privacy-policy & /privacy.' },
];

export default function AdminStorefrontPage() {
  const [activeTab, setActiveTab] = useState<'sections' | 'faqs' | 'blogs'>('sections');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sections & product image picker
  const [sectionsMap, setSectionsMap] = useState<Record<string, CmsSection>>({});
  const [selectedKey, setSelectedKey] = useState<string>('hero');
  const [sectionTitle, setSectionTitle] = useState<string>('');
  const [sectionActive, setSectionActive] = useState<boolean>(true);
  const [draftData, setDraftData] = useState<Record<string, any>>({});
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [pendingSectionKey, setPendingSectionKey] = useState<string | null>(null);
  const [savingSection, setSavingSection] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [products, setProducts] = useState<any[]>([]);

  // FAQs
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [faqForm, setFaqForm] = useState({ id: '', question: '', answer: '', display_order: 0, is_active: true });
  const [savingFaq, setSavingFaq] = useState(false);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<string | null>(null);

  // Blogs
  const [blogs, setBlogs] = useState<BlogItem[]>([]);
  const [blogModalOpen, setBlogModalOpen] = useState(false);
  const [savingBlog, setSavingBlog] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [confirmDeleteBlogId, setConfirmDeleteBlogId] = useState<string | null>(null);
  const [blogForm, setBlogForm] = useState({
    id: '',
    title: '',
    slug: '',
    category: '',
    excerpt: '',
    content: '',
    image_url: '',
    read_time: '4 min read',
    is_active: true,
  });

  const productImageChoices = useMemo(() => {
    const out: Array<{ label: string; url: string }> = [];
    for (const p of products) {
      if (Array.isArray(p.images) && p.images[0]) {
        out.push({ label: `${p.title} (₹${p.price})`, url: p.images[0] });
      }
    }
    return out;
  }, [products]);

  const selectSection = (key: string, map: Record<string, CmsSection>) => {
    setSelectedKey(key);
    setPendingSectionKey(null);
    const existing = map[key];
    const meta = SECTION_META.find((m) => m.key === key);
    const nextTitle = existing?.title || meta?.title || key;
    const nextActive = existing ? existing.is_active : true;
    const nextData = existing?.data ? JSON.parse(JSON.stringify(existing.data)) : {};
    setSectionTitle(nextTitle);
    setSectionActive(nextActive);
    setDraftData(nextData);
    setSavedSnapshot(JSON.stringify({ title: nextTitle, is_active: nextActive, data: nextData }));
  };

  const isSectionDirty = useMemo(() => {
    if (!savedSnapshot) return false;
    return JSON.stringify({ title: sectionTitle, is_active: sectionActive, data: draftData }) !== savedSnapshot;
  }, [sectionTitle, sectionActive, draftData, savedSnapshot]);

  const handleRequestSelectSection = (key: string) => {
    if (key === selectedKey) return;
    if (isSectionDirty) {
      setPendingSectionKey(key);
      return;
    }
    selectSection(key, sectionsMap);
  };

  const loadAll = async () => {
    setErrorMsg(null);
    try {
      const [secRes, faqRes, blogRes, prodRes] = await Promise.all([
        getAdminSections(),
        getAdminFaqs(),
        getAdminBlogs(),
        getAdminProducts({ includeInactive: true, limit: 100 }),
      ]);

      const nextMap: Record<string, CmsSection> = {};
      if (secRes.success && Array.isArray(secRes.data)) {
        for (const s of secRes.data) nextMap[s.key] = s;
      }
      setSectionsMap(nextMap);
      selectSection(selectedKey, nextMap);

      if (faqRes.success && Array.isArray(faqRes.data)) setFaqs(faqRes.data);
      if (blogRes.success && Array.isArray(blogRes.data)) setBlogs(blogRes.data);
      if (prodRes.success && Array.isArray(prodRes.data)) setProducts(prodRes.data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load CMS content.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleSaveSection = async () => {
    setErrorMsg(null);
    setSavingSection(true);
    try {
      const res = await upsertAdminSection(selectedKey, {
        title: sectionTitle,
        data: draftData,
        is_active: sectionActive,
      });
      if (res.success && res.data) {
        setSectionsMap((prev) => ({ ...prev, [selectedKey]: res.data }));
        setSavedSnapshot(JSON.stringify({ title: sectionTitle, is_active: sectionActive, data: draftData }));
        setPendingSectionKey(null);
        showToast(`Saved "${selectedKey}" section to PostgreSQL.`);
      } else {
        setErrorMsg(res.message || 'Failed to save section.');
      }
    } finally {
      setSavingSection(false);
    }
  };

  const uploadImageAndSet = async (
    file: File,
    slotKey: string,
    applyUrl: (url: string) => void
  ) => {
    setUploadingSlot(slotKey);
    try {
      const res = await uploadMediaFile(file);
      if (res.success && res.data?.url) {
        applyUrl(res.data.url);
        showToast('Uploaded image to Cloudflare R2.');
      } else {
        setErrorMsg(res.message || 'Upload failed.');
      }
    } finally {
      setUploadingSlot(null);
    }
  };

  const renderImagePicker = (
    label: string,
    slotKey: string,
    value: string,
    onChange: (url: string) => void
  ) => (
    <div className="bg-[#0b0d13] border border-gray-800 rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-gray-300">{label}</span>
        <div className="flex items-center gap-2">
          {productImageChoices.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onChange(e.target.value);
              }}
              className="px-2 py-1 bg-[#11141e] border border-gray-700 rounded-lg text-[11px] text-gray-300 max-w-[180px]"
            >
              <option value="">Pick from Product...</option>
              {productImageChoices.map((ch, i) => (
                <option key={i} value={ch.url}>
                  {ch.label}
                </option>
              ))}
            </select>
          )}
          <label className="cursor-pointer flex items-center space-x-1 px-2.5 py-1 bg-[#4e342e] hover:bg-[#5d3f37] text-white rounded-lg text-[11px]">
            <Upload className="w-3 h-3" />
            <span>{uploadingSlot === slotKey ? 'Uploading...' : 'Upload R2'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              disabled={uploadingSlot === slotKey}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadImageAndSet(f, slotKey, onChange);
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {value ? (
          <img src={resolveAssetUrl(value) || value} alt={label} className="w-12 h-14 object-cover rounded-lg border border-gray-700 shrink-0" />
        ) : (
          <div className="w-12 h-14 rounded-lg border border-dashed border-gray-700 flex items-center justify-center text-[10px] text-gray-600 shrink-0">
            None
          </div>
        )}
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... (uploaded R2 URL)"
          className="flex-1 px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-xs text-white"
        />
      </div>
    </div>
  );

  const setField = (field: string, value: any) => {
    setDraftData((prev) => ({ ...prev, [field]: value }));
  };

  const renderSectionEditor = () => {
    switch (selectedKey) {
      case 'brand':
        return (
          <div className="space-y-4 text-xs">
            {renderImagePicker('Header Logo (Transparent PNG / WebP)', 'brand_logo', draftData.logo_url || '', (url) => setField('logo_url', url))}
            {renderImagePicker('Primary Emblem Logo (Stacked)', 'brand_primary_logo', draftData.primary_logo_url || '', (url) => setField('primary_logo_url', url))}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Brand Name (Header Logo)</label>
                <input type="text" value={draftData.name || ''} onChange={(e) => setField('name', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Tagline</label>
                <input type="text" value={draftData.tagline || ''} onChange={(e) => setField('tagline', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Footer Brand Description</label>
              <textarea rows={3} value={draftData.description || ''} onChange={(e) => setField('description', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Support Email</label>
                <input type="email" value={draftData.support_email || ''} onChange={(e) => setField('support_email', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Website Domain</label>
                <input type="text" value={draftData.website || ''} onChange={(e) => setField('website', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div className="pt-2 border-t border-gray-800/80 space-y-2">
              <p className="text-[11px] font-medium text-gray-300">Social Links (Top Announcement Bar &amp; Footer)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-gray-400 mb-1">Instagram URL</label>
                  <input type="text" value={draftData.instagram_url || ''} onChange={(e) => setField('instagram_url', e.target.value)} placeholder="https://www.instagram.com/..." className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Facebook URL</label>
                  <input type="text" value={draftData.facebook_url || ''} onChange={(e) => setField('facebook_url', e.target.value)} placeholder="https://www.facebook.com/..." className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">YouTube URL</label>
                  <input type="text" value={draftData.youtube_url || ''} onChange={(e) => setField('youtube_url', e.target.value)} placeholder="https://www.youtube.com/@..." className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
                </div>
              </div>
              <p className="text-[11px] text-gray-500">Leave any social field empty to hide that icon from both the top bar and footer.</p>
            </div>
          </div>
        );

      case 'navigation': {
        const prefixLinks: Array<{ label: string; href: string }> = Array.isArray(draftData.prefix_links) ? draftData.prefix_links : [];
        const suffixLinks: Array<{ label: string; href: string }> = Array.isArray(draftData.suffix_links) ? draftData.suffix_links : [];
        const includeCategories = draftData.include_categories !== false;

        const renderNavGroup = (
          groupTitle: string,
          fieldKey: 'prefix_links' | 'suffix_links',
          list: Array<{ label: string; href: string }>
        ) => {
          const updateItem = (idx: number, patch: Partial<{ label: string; href: string }>) => {
            setField(
              fieldKey,
              list.map((item, i) => (i === idx ? { ...item, ...patch } : item))
            );
          };
          const moveItem = (idx: number, delta: -1 | 1) => {
            const target = idx + delta;
            if (target < 0 || target >= list.length) return;
            const next = [...list];
            [next[idx], next[target]] = [next[target], next[idx]];
            setField(fieldKey, next);
          };
          return (
            <div className="bg-[#0b0d13] border border-gray-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-gray-200">{groupTitle}</span>
                <button
                  type="button"
                  onClick={() => setField(fieldKey, [...list, { label: '', href: '/collections/' }])}
                  className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg text-[11px] cursor-pointer"
                >
                  + Add Link
                </button>
              </div>
              {list.length === 0 && (
                <p className="text-[11px] text-gray-500">No links in this group.</p>
              )}
              <div className="space-y-2">
                {list.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                    <input
                      type="text"
                      value={item.label || ''}
                      onChange={(e) => updateItem(idx, { label: e.target.value })}
                      placeholder="Label (e.g. New Arrivals)"
                      className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white"
                    />
                    <input
                      type="text"
                      value={item.href || ''}
                      onChange={(e) => updateItem(idx, { href: e.target.value })}
                      placeholder="/collections/new-arrivals"
                      className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-amber-300 font-mono"
                    />
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="px-2 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-200 rounded-lg cursor-pointer"
                        title="Move left"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === list.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="px-2 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-200 rounded-lg cursor-pointer"
                        title="Move right"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => setField(fieldKey, list.filter((_, i) => i !== idx))}
                        className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/30 rounded-lg cursor-pointer"
                        title="Remove link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        };

        return (
          <div className="space-y-4 text-xs">
            {renderNavGroup('Links Before Categories', 'prefix_links', prefixLinks)}

            <div className="bg-[#0b0d13] border border-gray-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCategories}
                  onChange={(e) => setField('include_categories', e.target.checked)}
                  className="accent-[#8d6e63]"
                />
                <span>Include active Categories &amp; Mega Menus between prefix and suffix links</span>
              </label>
              <Link
                href="/categories"
                className="px-3 py-1.5 bg-[#1a1f2e] hover:bg-[#252c40] border border-gray-700 text-gray-200 rounded-lg text-[11px] font-medium shrink-0"
              >
                Manage Categories →
              </Link>
            </div>

            {renderNavGroup('Links After Categories', 'suffix_links', suffixLinks)}
          </div>
        );
      }

      case 'announcement':
        return (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1">Announcement Text</label>
              <input type="text" value={draftData.text || ''} onChange={(e) => setField('text', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Link Path</label>
              <input type="text" value={draftData.link || ''} onChange={(e) => setField('link', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="bg-[#0b0d13] border border-gray-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-gray-300">Top Bar Social Icons (Instagram, Facebook &amp; YouTube)</p>
                <p className="text-[11px] text-gray-500">
                  Managed in <span className="text-gray-300">Brand &amp; Socials</span> so the top bar and footer stay in sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectSection('brand', sectionsMap)}
                className="px-3 py-1.5 bg-[#1a1f2e] hover:bg-[#252c40] border border-gray-700 text-gray-200 rounded-lg text-[11px] font-medium shrink-0 cursor-pointer"
              >
                Edit Social Links →
              </button>
            </div>
          </div>
        );

      case 'popular_searches':
        return (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1">Popular Search Terms (comma-separated)</label>
              <input
                type="text"
                value={Array.isArray(draftData.terms) ? draftData.terms.join(', ') : ''}
                onChange={(e) =>
                  setField(
                    'terms',
                    e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  )
                }
                className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
              />
            </div>
          </div>
        );

      case 'hero':
        return (
          <div className="space-y-4 text-xs">
            {renderImagePicker('Hero Background Image', 'hero_img', draftData.image_url || '', (url) => setField('image_url', url))}
            <div>
              <label className="block text-gray-400 mb-1">Headline</label>
              <input type="text" value={draftData.headline || ''} onChange={(e) => setField('headline', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Subtitle</label>
              <input type="text" value={draftData.subtitle || ''} onChange={(e) => setField('subtitle', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Button Text</label>
                <input type="text" value={draftData.cta_label || ''} onChange={(e) => setField('cta_label', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Button Link</label>
                <input type="text" value={draftData.cta_link || ''} onChange={(e) => setField('cta_link', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
          </div>
        );

      case 'everyday_essentials':
        return (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Eyebrow</label>
                <input type="text" value={draftData.eyebrow || ''} onChange={(e) => setField('eyebrow', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Title</label>
                <input type="text" value={draftData.title || ''} onChange={(e) => setField('title', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Subtitle</label>
              <input type="text" value={draftData.subtitle || ''} onChange={(e) => setField('subtitle', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Button Label</label>
                <input type="text" value={draftData.cta_label || ''} onChange={(e) => setField('cta_label', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Button Link</label>
                <input type="text" value={draftData.cta_link || ''} onChange={(e) => setField('cta_link', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
          </div>
        );

      case 'shop_by_price': {
        const tiers: any[] = Array.isArray(draftData.tiers) ? draftData.tiers : [];
        const updateTier = (idx: number, patch: Record<string, any>) => {
          const next = tiers.map((t, i) => (i === idx ? { ...t, ...patch } : t));
          setField('tiers', next);
        };
        return (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1">Section Heading</label>
              <input type="text" value={draftData.heading || ''} onChange={(e) => setField('heading', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-300 font-medium">Price Cards</span>
              <button
                type="button"
                onClick={() => setField('tiers', [...tiers, { price: '1999/-', maxPrice: 1999, backImage: '', frontImage: '' }])}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg"
              >
                + Add Price Card
              </button>
            </div>
            <div className="space-y-4">
              {tiers.map((tier, idx) => (
                <div key={idx} className="bg-[#0b0d13]/70 border border-gray-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid grid-cols-2 gap-3 flex-1">
                      <div>
                        <label className="block text-gray-500 mb-1">Display Price (e.g. 999/-)</label>
                        <input type="text" value={tier.price || ''} onChange={(e) => updateTier(idx, { price: e.target.value })} className="w-full px-2.5 py-1.5 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                      </div>
                      <div>
                        <label className="block text-gray-500 mb-1">Filter Max Price (₹)</label>
                        <input type="number" value={tier.maxPrice || 0} onChange={(e) => updateTier(idx, { maxPrice: parseInt(e.target.value, 10) || 0 })} className="w-full px-2.5 py-1.5 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                      </div>
                    </div>
                    <button type="button" onClick={() => setField('tiers', tiers.filter((_, i) => i !== idx))} className="p-2 text-red-400 hover:bg-red-950/30 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {renderImagePicker('Back Square Image', `tier_back_${idx}`, tier.backImage || '', (url) => updateTier(idx, { backImage: url }))}
                  {renderImagePicker('Front Portrait Image', `tier_front_${idx}`, tier.frontImage || '', (url) => updateTier(idx, { frontImage: url }))}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'featured_banners': {
        const banners: any[] = Array.isArray(draftData.banners) ? draftData.banners : [];
        const updateBanner = (idx: number, patch: Record<string, any>) => {
          setField('banners', banners.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
        };
        return (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-300 font-medium">Featured Collection Banners (2-column)</span>
              <button
                type="button"
                onClick={() => setField('banners', [...banners, { eyebrow: '', title: '', cta_label: 'SHOP', link: '/collections/all', image_url: '' }])}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg"
              >
                + Add Banner
              </button>
            </div>
            {banners.map((b, idx) => (
              <div key={idx} className="bg-[#0b0d13]/70 border border-gray-800 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400 font-semibold">Banner #{idx + 1}</span>
                  <button type="button" onClick={() => setField('banners', banners.filter((_, i) => i !== idx))} className="p-1.5 text-red-400 hover:bg-red-950/30 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {renderImagePicker('Banner Image', `banner_${idx}`, b.image_url || '', (url) => updateBanner(idx, { image_url: url }))}
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Eyebrow (e.g. DESIGNER SAREES)" value={b.eyebrow || ''} onChange={(e) => updateBanner(idx, { eyebrow: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <input type="text" placeholder="Headline" value={b.title || ''} onChange={(e) => updateBanner(idx, { title: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <input type="text" placeholder="Button Label (e.g. SHOP)" value={b.cta_label || ''} onChange={(e) => updateBanner(idx, { cta_label: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <input type="text" placeholder="Link (e.g. /collections/sarees)" value={b.link || ''} onChange={(e) => updateBanner(idx, { link: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'testimonials':
        return (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Heading</label>
                <input type="text" value={draftData.heading || ''} onChange={(e) => setField('heading', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Subheading</label>
                <input type="text" value={draftData.subheading || ''} onChange={(e) => setField('subheading', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Eyebrow</label>
                <input type="text" value={draftData.eyebrow || ''} onChange={(e) => setField('eyebrow', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Editorial Title</label>
                <input type="text" value={draftData.title || ''} onChange={(e) => setField('title', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Editorial Description</label>
              <textarea rows={3} value={draftData.description || ''} onChange={(e) => setField('description', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Button Label</label>
                <input type="text" value={draftData.cta_label || ''} onChange={(e) => setField('cta_label', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Button Link</label>
                <input type="text" value={draftData.cta_link || ''} onChange={(e) => setField('cta_link', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            {renderImagePicker('Back Photo (Left Overlapping)', 'test_back', draftData.back_image_url || '', (url) => setField('back_image_url', url))}
            {renderImagePicker('Front Photo (Right Overlapping)', 'test_front', draftData.front_image_url || '', (url) => setField('front_image_url', url))}
          </div>
        );

      case 'influencer_picks': {
        const cards: any[] = Array.isArray(draftData.cards) ? draftData.cards : [];
        const updateCard = (idx: number, patch: Record<string, any>) => {
          setField('cards', cards.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
        };
        return (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-300 font-medium">Influencer Lookbook Cards (4-column grid)</span>
              <button
                type="button"
                onClick={() => setField('cards', [...cards, { eyebrow: 'TRENDING NOW:', title: 'Influencer Picks', link: '/collections/all', image_url: '' }])}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg"
              >
                + Add Card
              </button>
            </div>
            {cards.map((c, idx) => (
              <div key={idx} className="bg-[#0b0d13]/70 border border-gray-800 rounded-xl p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400 font-semibold">Card #{idx + 1}</span>
                  <button type="button" onClick={() => setField('cards', cards.filter((_, i) => i !== idx))} className="p-1.5 text-red-400 hover:bg-red-950/30 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {renderImagePicker('Card Image', `inf_${idx}`, c.image_url || '', (url) => updateCard(idx, { image_url: url }))}
                <div className="grid grid-cols-3 gap-3">
                  <input type="text" placeholder="Eyebrow" value={c.eyebrow || ''} onChange={(e) => updateCard(idx, { eyebrow: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <input type="text" placeholder="Title" value={c.title || ''} onChange={(e) => updateCard(idx, { title: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <input type="text" placeholder="Link URL" value={c.link || ''} onChange={(e) => updateCard(idx, { link: e.target.value })} className="px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'press_feature':
        return (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1">Scrolling Marquee Text</label>
              <input type="text" value={draftData.marquee || ''} onChange={(e) => setField('marquee', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Publication Badge</label>
                <input type="text" value={draftData.publication || ''} onChange={(e) => setField('publication', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Heading</label>
                <input type="text" value={draftData.heading || ''} onChange={(e) => setField('heading', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Feature Copy</label>
              <textarea rows={3} value={draftData.description || ''} onChange={(e) => setField('description', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Button Label</label>
                <input type="text" value={draftData.cta_label || ''} onChange={(e) => setField('cta_label', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Button Link</label>
                <input type="text" value={draftData.cta_link || ''} onChange={(e) => setField('cta_link', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            {renderImagePicker('Main Cover Image', 'press_main', draftData.main_image_url || '', (url) => setField('main_image_url', url))}
            {renderImagePicker('Inset Detail Image', 'press_detail', draftData.detail_image_url || '', (url) => setField('detail_image_url', url))}
          </div>
        );

      case 'about_page':
        return (
          <div className="space-y-4 text-xs">
            {renderImagePicker('About Studio Image', 'about_img', draftData.image_url || '', (url) => setField('image_url', url))}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Eyebrow</label>
                <input type="text" value={draftData.eyebrow || ''} onChange={(e) => setField('eyebrow', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Headline</label>
                <input type="text" value={draftData.headline || ''} onChange={(e) => setField('headline', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Intro Paragraph</label>
              <textarea rows={2} value={draftData.intro || ''} onChange={(e) => setField('intro', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Philosophy Eyebrow</label>
                <input type="text" value={draftData.philosophy_eyebrow || ''} onChange={(e) => setField('philosophy_eyebrow', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Philosophy Title</label>
                <input type="text" value={draftData.philosophy_title || ''} onChange={(e) => setField('philosophy_title', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Paragraph 1</label>
              <textarea rows={3} value={draftData.paragraph_1 || ''} onChange={(e) => setField('paragraph_1', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Paragraph 2</label>
              <textarea rows={3} value={draftData.paragraph_2 || ''} onChange={(e) => setField('paragraph_2', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
          </div>
        );

      case 'contact_info':
        return (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1">Atelier / Studio Name</label>
              <input type="text" value={draftData.atelier_title || ''} onChange={(e) => setField('atelier_title', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Address Lines (one per line)</label>
              <textarea
                rows={3}
                value={Array.isArray(draftData.atelier_lines) ? draftData.atelier_lines.join('\n') : ''}
                onChange={(e) => setField('atelier_lines', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
                className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Concierge Hours (one per line)</label>
              <textarea
                rows={2}
                value={Array.isArray(draftData.hours_lines) ? draftData.hours_lines.join('\n') : ''}
                onChange={(e) => setField('hours_lines', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
                className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Support Email</label>
                <input type="email" value={draftData.support_email || ''} onChange={(e) => setField('support_email', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Website</label>
                <input type="text" value={draftData.website || ''} onChange={(e) => setField('website', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
          </div>
        );

      default: {
        // Policy sections: shipping_policy, returns_policy, terms_policy, privacy_policy
        const blocks: any[] = Array.isArray(draftData.sections) ? draftData.sections : [];
        const updateBlock = (idx: number, patch: Record<string, any>) => {
          setField('sections', blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
        };
        return (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-400 mb-1">Eyebrow</label>
                <input type="text" value={draftData.eyebrow || ''} onChange={(e) => setField('eyebrow', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
              <div>
                <label className="block text-gray-400 mb-1">Page Heading</label>
                <input type="text" value={draftData.heading || ''} onChange={(e) => setField('heading', e.target.value)} className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-300 font-medium">Policy Paragraphs</span>
              <button
                type="button"
                onClick={() => setField('sections', [...blocks, { title: '', body: '' }])}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-amber-300 rounded-lg"
              >
                + Add Section
              </button>
            </div>
            {blocks.map((blk, idx) => (
              <div key={idx} className="bg-[#0b0d13]/70 border border-gray-800 rounded-xl p-4 space-y-2">
                <div className="flex justify-between gap-2">
                  <input type="text" placeholder="Section Title" value={blk.title || ''} onChange={(e) => updateBlock(idx, { title: e.target.value })} className="flex-1 px-3 py-1.5 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
                  <button type="button" onClick={() => setField('sections', blocks.filter((_, i) => i !== idx))} className="p-1.5 text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea rows={3} placeholder="Policy body text..." value={blk.body || ''} onChange={(e) => updateBlock(idx, { body: e.target.value })} className="w-full px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white" />
              </div>
            ))}
          </div>
        );
      }
    }
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqForm.question.trim() || !faqForm.answer.trim()) return;
    setSavingFaq(true);
    try {
      const res = faqForm.id
        ? await updateAdminFaq(faqForm.id, faqForm)
        : await createAdminFaq(faqForm);
      if (res.success) {
        setFaqForm({ id: '', question: '', answer: '', display_order: 0, is_active: true });
        const refreshed = await getAdminFaqs();
        if (refreshed.success && refreshed.data) setFaqs(refreshed.data);
        showToast('FAQ saved.');
      } else {
        setErrorMsg(res.message || 'Failed to save FAQ.');
      }
    } finally {
      setSavingFaq(false);
    }
  };

  const handleDeleteFaq = async (id: string) => {
    setConfirmDeleteFaqId(null);
    const res = await deleteAdminFaq(id);
    if (res.success) {
      setFaqs((prev) => prev.filter((f) => f.id !== id));
      showToast('FAQ deleted.');
    } else {
      setErrorMsg(res.message || 'Failed to delete FAQ.');
    }
  };

  const openBlogModal = (post?: BlogItem) => {
    setErrorMsg(null);
    if (post) {
      setSlugManuallyEdited(true);
      setBlogForm({
        id: post.id,
        title: post.title,
        slug: post.slug,
        category: post.category || '',
        excerpt: post.excerpt || '',
        content: post.content || '',
        image_url: post.image_url || '',
        read_time: post.read_time || '4 min read',
        is_active: post.is_active,
      });
    } else {
      setSlugManuallyEdited(false);
      setBlogForm({
        id: '',
        title: '',
        slug: '',
        category: 'Styling Guide',
        excerpt: '',
        content: '',
        image_url: '',
        read_time: '4 min read',
        is_active: true,
      });
    }
    setBlogModalOpen(true);
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBlog(true);
    try {
      const res = blogForm.id
        ? await updateAdminBlog(blogForm.id, blogForm)
        : await createAdminBlog(blogForm);
      if (res.success) {
        setBlogModalOpen(false);
        const refreshed = await getAdminBlogs();
        if (refreshed.success && refreshed.data) setBlogs(refreshed.data);
        showToast('Blog post saved.');
      } else {
        setErrorMsg(res.message || 'Failed to save blog post.');
      }
    } finally {
      setSavingBlog(false);
    }
  };

  const handleDeleteBlog = async (id: string) => {
    setConfirmDeleteBlogId(null);
    const res = await deleteAdminBlog(id);
    if (res.success) {
      setBlogs((prev) => prev.filter((b) => b.id !== id));
      showToast('Blog post deleted.');
    } else {
      setErrorMsg(res.message || 'Failed to delete blog post.');
    }
  };

  const currentMeta = SECTION_META.find((m) => m.key === selectedKey);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Storefront CMS
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Visually manage homepage banners, R2 images, brand info, policies, FAQs, and journal posts.
          </p>
        </div>

        <div className="flex bg-[#11141e] border border-gray-800 rounded-xl p-1 text-xs">
          {(['sections', 'faqs', 'blogs'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg capitalize font-medium transition-colors ${
                activeTab === tab ? 'bg-[#4e342e] text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab === 'sections' ? 'Storefront Sections' : tab === 'faqs' ? 'FAQs' : 'Journal / Blogs'}
            </button>
          ))}
        </div>
      </div>

      {/* Placement Map Guide */}
      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-4 text-xs flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-gray-300 space-y-1">
          <p className="font-semibold text-white">How products &amp; images map to your storefront UI:</p>
          <p className="text-gray-400 leading-relaxed">
            <strong>Collection List (8 arches):</strong> Categories page (requires category R2 image) •{' '}
            <strong>Featured Collection Grid (4 cards):</strong> Products with &ldquo;Homepage: Featured Collection Grid&rdquo; checked •{' '}
            <strong>Curated Highlights Carousel:</strong> Products with &ldquo;Homepage: Curated Highlights&rdquo; checked •{' '}
            <strong>New Arrivals / Bestsellers / Sale:</strong> Product Tag •{' '}
            <strong>Hero, Shop By Price, Featured Banners, Testimonials, Influencer Picks, Vogue:</strong> Configured visually below.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-950/50 border border-emerald-700/60 text-emerald-200 px-4 py-3 rounded-xl text-xs flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-950/50 border border-red-800/60 text-red-200 px-4 py-3 rounded-xl text-xs">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-gray-400 text-xs">Loading CMS data...</div>
      ) : activeTab === 'sections' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-[#11141e] border border-gray-800/80 rounded-2xl p-4 space-y-1.5 h-fit">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest px-2 pb-2 font-semibold">
              Sections
            </p>
            {SECTION_META.map((meta) => {
              const saved = sectionsMap[meta.key];
              const isSelected = selectedKey === meta.key;
              return (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => handleRequestSelectSection(meta.key)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-left transition-colors ${
                    isSelected
                      ? 'bg-[#4e342e]/40 text-white border border-[#8d6e63]/40'
                      : 'text-gray-300 hover:bg-gray-800/40'
                  }`}
                >
                  <span>{meta.label}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full ${
                      saved
                        ? saved.is_active
                          ? 'bg-emerald-950 text-emerald-300'
                          : 'bg-gray-800 text-gray-400'
                        : 'bg-amber-950/70 text-amber-300'
                    }`}
                  >
                    {saved ? (saved.is_active ? 'Active' : 'Hidden') : 'Draft'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-[#11141e] border border-gray-800/80 rounded-2xl p-6 space-y-5">
            {pendingSectionKey && (
              <div className="bg-amber-950/40 border border-amber-700/60 text-amber-200 px-4 py-3 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2">
                <span>You have unsaved changes on &ldquo;{selectedKey}&rdquo;.</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingSectionKey(null)}
                    className="px-3 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg"
                  >
                    Stay &amp; Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSection(pendingSectionKey, sectionsMap)}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg"
                  >
                    Discard &amp; Switch
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-800 pb-4">
              <div>
                <h3 className="text-base font-serif text-white">
                  {currentMeta?.label || selectedKey}
                </h3>
                {currentMeta?.description && (
                  <p className="text-[11px] text-gray-400 mt-0.5">{currentMeta.description}</p>
                )}
              </div>

              <label className="flex items-center space-x-2 text-xs text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sectionActive}
                  onChange={(e) => setSectionActive(e.target.checked)}
                  className="rounded border-gray-700 bg-[#0b0d13]"
                />
                <span>Visible on Storefront</span>
              </label>
            </div>

            {renderSectionEditor()}

            <div className="flex justify-end pt-3 border-t border-gray-800">
              <button
                type="button"
                disabled={savingSection}
                onClick={handleSaveSection}
                className="flex items-center space-x-2 px-5 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl border border-[#8d6e63]/40"
              >
                <Save className="w-4 h-4" />
                <span>{savingSection ? 'Saving...' : 'Save Section'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : activeTab === 'faqs' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveFaq}
            className="lg:col-span-5 bg-[#11141e] border border-gray-800/80 rounded-2xl p-6 space-y-4 h-fit text-xs"
          >
            <h3 className="text-base font-serif text-white">
              {faqForm.id ? 'Edit FAQ' : 'Add New FAQ'}
            </h3>
            <div>
              <label className="block text-gray-400 mb-1">Question *</label>
              <input
                type="text"
                required
                value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block text-gray-400 mb-1">Answer *</label>
              <textarea
                rows={4}
                required
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="block text-gray-400 mb-1">Order</label>
                <input
                  type="number"
                  value={faqForm.display_order}
                  onChange={(e) => setFaqForm({ ...faqForm, display_order: parseInt(e.target.value, 10) || 0 })}
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                />
              </div>
              <label className="flex items-center space-x-2 text-gray-300 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={faqForm.is_active}
                  onChange={(e) => setFaqForm({ ...faqForm, is_active: e.target.checked })}
                />
                <span>Active</span>
              </label>
            </div>
            <div className="flex gap-2">
              {faqForm.id && (
                <button
                  type="button"
                  onClick={() => setFaqForm({ id: '', question: '', answer: '', display_order: 0, is_active: true })}
                  className="px-4 py-2 bg-gray-800 text-gray-300 rounded-xl"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={savingFaq}
                className="px-5 py-2 bg-[#4e342e] hover:bg-[#5d3f37] disabled:opacity-50 text-white font-semibold rounded-xl"
              >
                {savingFaq ? 'Saving...' : faqForm.id ? 'Update FAQ' : 'Create FAQ'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {faqs.length === 0 ? (
              <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-8 text-center text-xs text-gray-500">
                No FAQs in database yet.
              </div>
            ) : (
              faqs.map((faq) => (
                <div key={faq.id} className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-4 flex justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-white">{faq.question}</div>
                    <p className="text-xs text-gray-400 mt-1">{faq.answer}</p>
                    <span className="text-[10px] text-gray-500 mt-2 inline-block">
                      Order: {faq.display_order} • {faq.is_active ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  <div className="flex items-start space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFaqForm(faq)}
                      className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteFaqId === faq.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteFaq(faq.id)}
                        className="px-2 py-1.5 bg-red-600 text-white rounded-lg text-[10px] font-semibold"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFaqId(faq.id)}
                        className="p-2 bg-red-950/60 hover:bg-red-900/60 text-red-400 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => openBlogModal()}
              className="flex items-center space-x-2 px-4 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl border border-[#8d6e63]/40"
            >
              <Plus className="w-4 h-4" />
              <span>Add Journal Story</span>
            </button>
          </div>

          {blogs.length === 0 ? (
            <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-10 text-center text-xs text-gray-500">
              No blog posts in database yet. Click &ldquo;Add Journal Story&rdquo; to publish one.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {blogs.map((post) => (
                <div key={post.id} className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden flex flex-col">
                  {post.image_url && (
                    <img src={resolveAssetUrl(post.image_url) || post.image_url} alt={post.title} className="w-full h-40 object-cover" />
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-amber-400">
                        {post.category || 'Journal'} {post.read_time ? `• ${post.read_time}` : ''}
                      </span>
                      <h4 className="text-sm font-serif text-white mt-1">{post.title}</h4>
                      <p className="text-[10px] font-mono text-gray-500 mt-0.5">/{post.slug}</p>
                      <p className="text-xs text-gray-400 mt-1 line-clamp-2">{post.excerpt}</p>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-gray-800/60">
                      <span className="text-[10px] text-gray-500">{post.is_active ? 'Published' : 'Draft'}</span>
                      <div className="flex space-x-2">
                        <button
                          type="button"
                          onClick={() => openBlogModal(post)}
                          className="p-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteBlogId === post.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteBlog(post.id)}
                            className="px-2 py-1 bg-red-600 text-white rounded-lg text-[10px] font-semibold"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBlogId(post.id)}
                            className="p-1.5 bg-red-950/60 hover:bg-red-900/60 text-red-400 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {blogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <h3 className="text-base font-serif text-white">
                {blogForm.id ? 'Edit Journal Story' : 'Create Journal Story'}
              </h3>
              <button type="button" onClick={() => setBlogModalOpen(false)} className="text-gray-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBlog} className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-400 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={blogForm.title}
                  onChange={(e) =>
                    setBlogForm((prev) => ({
                      ...prev,
                      title: e.target.value,
                      slug:
                        prev.id || slugManuallyEdited
                          ? prev.slug
                          : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-gray-400 mb-1">Slug *</label>
                  <input
                    type="text"
                    required
                    value={blogForm.slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setBlogForm({ ...blogForm, slug: e.target.value });
                    }}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-amber-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Category</label>
                  <input
                    type="text"
                    value={blogForm.category}
                    onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Read Time</label>
                  <input
                    type="text"
                    value={blogForm.read_time}
                    onChange={(e) => setBlogForm({ ...blogForm, read_time: e.target.value })}
                    placeholder="4 min read"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                  />
                </div>
              </div>

              {renderImagePicker('Cover Image', 'blog_cover', blogForm.image_url, (url) =>
                setBlogForm((prev) => ({ ...prev, image_url: url }))
              )}

              <div>
                <label className="block text-gray-400 mb-1">Excerpt</label>
                <textarea
                  rows={2}
                  value={blogForm.excerpt}
                  onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block text-gray-400 mb-1">Full Content</label>
                <textarea
                  rows={5}
                  value={blogForm.content}
                  onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center space-x-2 text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blogForm.is_active}
                    onChange={(e) => setBlogForm({ ...blogForm, is_active: e.target.checked })}
                  />
                  <span>Published</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBlogModalOpen(false)}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBlog}
                    className="px-5 py-2 bg-[#4e342e] hover:bg-[#5d3f37] disabled:opacity-50 text-white font-semibold rounded-xl"
                  >
                    {savingBlog ? 'Saving...' : 'Save Story'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
