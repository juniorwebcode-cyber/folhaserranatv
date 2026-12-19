import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Loader2,
  MapPin,
  Navigation,
  Play,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import { upload } from '@vercel/blob/client';
import { CompanyCard, NicheIcon } from '../../components/CompanyCard';
import { DeviceUploadField } from '../../components/DeviceUploadField';
import { VozMediaViewer } from '../../components/VozMediaViewer';
import { usePortal } from '../../context/PortalContext';
import {
  BUSINESS_CATEGORIES,
  resolvePixHolder,
  resolvePixKey,
} from '../../data/seedCatalog';
import {
  inferNicheFromCategory,
  parseSponsorVideoUrl,
  resolveSponsorTemplate,
  SPONSOR_NICHE_LIST,
  type SponsorNicheId,
} from '../../data/sponsorTemplates';
import type {
  Banner,
  Category,
  ClassifiedAd,
  CommentItem,
  CommercialLead,
  Company,
  CompanyMenuItem,
  JobVacancy,
  MenuItem,
  Plan,
  PublicService,
  RadioProgram,
  Restaurant,
  SocialLink,
  TourismSpot,
  UserProfile,
  UserRole,
  VideoItem,
} from '../../types/portal';

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const AdminModules: React.FC<{ sectionId: string }> = ({ sectionId }) => {
  const {
    state,
    adminSession,
    saveItem,
    deleteItem,
    saveSettings,
    saveRadioSettings,
    refreshAdminData,
    logAudit,
  } = usePortal();

  const [notice, setNotice] = useState<string | null>(null);
  const [noticeIsError, setNoticeIsError] = useState(false);

  // Local forms per module
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<Category['type']>('news');

  const [radioForm, setRadioForm] = useState(state.radioSettings);
  useEffect(() => {
    setRadioForm(state.radioSettings);
  }, [state.radioSettings]);

  const [socialDrafts, setSocialDrafts] = useState<Record<string, { label: string; url: string }>>({});
  const [newSocialForm, setNewSocialForm] = useState<{ label: string; url: string; platform: SocialLink['platform'] }>({
    label: '',
    url: '',
    platform: 'instagram',
  });
  const [progForm, setProgForm] = useState<Partial<RadioProgram>>({
    title: '',
    host: '',
    days: 'Segunda a Sexta',
    startTime: '08:00',
    endTime: '10:00',
  });

  const [videoForm, setVideoForm] = useState<Partial<VideoItem>>({
    title: '',
    youtubeUrl: '',
    category: 'reportagens',
    description: '',
  });

  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [companyForm, setCompanyForm] = useState<Partial<Company>>({
    name: '',
    category: BUSINESS_CATEGORIES[0],
    nicheTemplate: 'restaurante',
    address: '',
    neighborhood: '',
    city: 'Iracema — CE',
    zipCode: '62980-000',
    reference: '',
    latitude: -5.8118,
    longitude: -38.3072,
    googleMapsUrl: '',
    phone: '',
    whatsapp: '',
    instagram: '',
    hours: '08:00 às 18:00',
    description: '',
    services: '',
    promotions: '',
    logoUrl: '',
    coverUrl: '',
    galleryUrls: [],
    videoUrls: [],
    highlights: [],
    menuTitle: '',
    menuUrl: '',
    menuItems: [],
    planId: '',
    isSponsor: false,
    status: 'active',
    featured: true,
  });
  const [newCompanyPhotoUrl, setNewCompanyPhotoUrl] = useState('');
  const [newCompanyVideoUrl, setNewCompanyVideoUrl] = useState('');
  const [newCompanyHighlight, setNewCompanyHighlight] = useState('');
  const [showCompanyLivePreview, setShowCompanyLivePreview] = useState(false);
  const [editingMenuDraftId, setEditingMenuDraftId] = useState<string | null>(null);
  const [companyMenuDraft, setCompanyMenuDraft] = useState<{
    name: string;
    category: string;
    price: string;
    durationOrUnit: string;
    badge: string;
    description: string;
    imageUrl: string;
    available: boolean;
  }>({
    name: '',
    category: 'Destaques',
    price: '',
    durationOrUnit: '',
    badge: '',
    description: '',
    imageUrl: '',
    available: true,
  });

  const resetCompanyMenuDraft = () => {
    setEditingMenuDraftId(null);
    setCompanyMenuDraft({
      name: '',
      category: 'Destaques',
      price: '',
      durationOrUnit: '',
      badge: '',
      description: '',
      imageUrl: '',
      available: true,
    });
  };

  const resetCompanyForm = () => {
    setEditingCompanyId(null);
    setNewCompanyPhotoUrl('');
    setNewCompanyVideoUrl('');
    setNewCompanyHighlight('');
    setShowCompanyLivePreview(false);
    resetCompanyMenuDraft();
    setCompanyForm({
      name: '',
      category: BUSINESS_CATEGORIES[0],
      nicheTemplate: 'restaurante',
      address: '',
      neighborhood: '',
      city: 'Iracema — CE',
      zipCode: '62980-000',
      reference: '',
      latitude: -5.8118,
      longitude: -38.3072,
      googleMapsUrl: '',
      phone: '',
      whatsapp: '',
      instagram: '',
      hours: '08:00 às 18:00',
      description: '',
      services: '',
      promotions: '',
      logoUrl: '',
      coverUrl: '',
      galleryUrls: [],
      videoUrls: [],
      highlights: [],
      menuTitle: '',
      menuUrl: '',
      menuItems: [],
      planId: '',
      isSponsor: false,
      status: 'active',
      featured: true,
    });
  };

  const startEditCompany = (company: Company) => {
    setEditingCompanyId(company.id || null);
    setNewCompanyPhotoUrl('');
    setNewCompanyVideoUrl('');
    setNewCompanyHighlight('');
    resetCompanyMenuDraft();
    setCompanyForm({
      name: company.name || '',
      category: company.category || BUSINESS_CATEGORIES[0],
      nicheTemplate: company.nicheTemplate || inferNicheFromCategory(company.category),
      address: company.address || '',
      neighborhood: company.neighborhood || '',
      city: company.city || 'Iracema — CE',
      zipCode: company.zipCode || '62980-000',
      reference: company.reference || '',
      latitude: company.latitude ?? -5.8118,
      longitude: company.longitude ?? -38.3072,
      googleMapsUrl: company.googleMapsUrl || '',
      phone: company.phone || '',
      whatsapp: company.whatsapp || '',
      instagram: company.instagram || '',
      hours: company.hours || '08:00 às 18:00',
      description: company.description || '',
      services: company.services || '',
      promotions: company.promotions || '',
      logoUrl: company.logoUrl || '',
      coverUrl: company.coverUrl || '',
      galleryUrls: Array.isArray(company.galleryUrls) ? [...company.galleryUrls] : [],
      videoUrls: Array.isArray(company.videoUrls) ? [...company.videoUrls] : [],
      highlights: Array.isArray(company.highlights) ? [...company.highlights] : [],
      menuTitle: company.menuTitle || '',
      menuUrl: company.menuUrl || '',
      menuItems: Array.isArray(company.menuItems)
        ? company.menuItems.map((it, idx) => ({
            ...it,
            id: it.id || `mitem-${idx}-${(it.name || 'item').slice(0, 8)}`,
          }))
        : [],
      planId: company.planId || '',
      isSponsor: Boolean(company.isSponsor),
      status: company.status || 'active',
      featured: Boolean(company.featured),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [tourForm, setTourForm] = useState<Partial<TourismSpot>>({
    name: '',
    category: 'Serra',
    location: 'Iracema — CE',
    description: '',
    imageUrl: '',
  });

  const [restForm, setRestForm] = useState<Partial<Restaurant>>({
    name: '',
    type: 'Restaurante',
    cuisine: '',
    address: '',
    whatsapp: '',
    hours: '',
    imageUrl: '',
    description: '',
  });

  const [menuForm, setMenuForm] = useState<Partial<MenuItem>>({
    restaurantId: state.restaurants[0]?.id || '',
    name: '',
    price: 0,
    description: '',
    isCombo: false,
    imageUrl: '',
  });
  useEffect(() => {
    if (!menuForm.restaurantId && state.restaurants[0]?.id) {
      setMenuForm((prev) => ({ ...prev, restaurantId: state.restaurants[0]?.id || '' }));
    }
  }, [menuForm.restaurantId, state.restaurants]);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState<Partial<JobVacancy>>({
    title: '',
    company: '',
    city: 'Iracema — CE',
    type: 'CLT',
    salary: '',
    description: '',
    requirements: '',
    contact: '',
    deadline: '',
  });

  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classForm, setClassForm] = useState<Partial<ClassifiedAd>>({
    title: '',
    category: 'Produtos',
    price: '',
    city: 'Iracema — CE',
    description: '',
    contact: '',
    imageUrl: '',
  });

  const [bannerForm, setBannerForm] = useState<Partial<Banner>>({
    title: '',
    slot: 'topo',
    advertiser: '',
    targetUrl: '',
    imageUrl: '',
  });

  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceForm, setServiceForm] = useState<Partial<PublicService>>({
    name: '',
    category: 'Órgão Público',
    phone: '',
    address: '',
    hours: '',
    notes: '',
    mapUrl: '',
    isEmergency: false,
  });

  const [vozAdminAuthor, setVozAdminAuthor] = useState('');
  const [vozAdminType, setVozAdminType] = useState<
    'Elogio' | 'Denúncia' | 'Sugestão' | 'Flagrante' | 'Relato'
  >('Elogio');
  const [vozAdminContent, setVozAdminContent] = useState('');
  const [vozAdminFile, setVozAdminFile] = useState<File | null>(null);
  const [vozAdminUploading, setVozAdminUploading] = useState(false);
  const [vozModFilter, setVozModFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [vozShowPublishForm, setVozShowPublishForm] = useState(false);
  const [vozRefreshing, setVozRefreshing] = useState(false);
  const [commentModFilter, setCommentModFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('all');

  const [leadForm, setLeadForm] = useState<Partial<CommercialLead>>({
    companyName: '',
    contactName: '',
    phone: '',
    email: '',
    interestedPlan: 'Plano Profissional',
    stage: 'prospeccao',
    estimatedValue: 100,
    notes: '',
  });

  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'JORNALISTA' as UserRole,
  });

  const [settingsForm, setSettingsForm] = useState(state.settings);
  useEffect(() => {
    setSettingsForm(state.settings);
  }, [state.settings]);

  // Commercial Plans Editor state
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState<{
    name: string;
    price: string;
    billingCycle: Plan['billingCycle'];
    order: string;
    description: string;
    featuresText: string;
    highlighted: boolean;
    active: boolean;
  }>({
    name: '',
    price: '99',
    billingCycle: 'monthly',
    order: String(state.plans.length + 1),
    description: '',
    featuresText: '',
    highlighted: false,
    active: true,
  });

  // AI Central state
  const [aiTask, setAiTask] = useState<
    'draft_article' | 'correct' | 'rewrite' | 'seo' | 'video_desc' | 'commercial_copy' | 'crm_message'
  >('commercial_copy');
  const [aiInput, setAiInput] = useState('');
  const [aiOutput, setAiOutput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  // Security password change state
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  const flash = (msg: string, isError = false) => {
    setNoticeIsError(isError);
    setNotice(msg);
    setTimeout(() => setNotice(null), 5000);
  };

  const runPersist = async (action: () => Promise<unknown>, successMsg?: string): Promise<boolean> => {
    try {
      await action();
      if (successMsg) flash(successMsg, false);
      return true;
    } catch (err) {
      flash(
        err instanceof Error ? err.message : 'Não foi possível gravar a alteração no banco de dados.',
        true
      );
      return false;
    }
  };

  const noticeClassName = noticeIsError
    ? 'text-xs text-red-700 font-semibold'
    : 'text-xs text-[#205d39] font-semibold';

  // =========================================================================
  // 4. CATEGORIAS
  // =========================================================================
  if (sectionId === 'categorias') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Categorias do Portal</h1>
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              placeholder="Nome da categoria"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg flex-1 min-w-[200px]"
            />
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as Category['type'])}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              <option value="news">Notícias</option>
              <option value="business">Guia Comercial</option>
              <option value="classified">Classificados</option>
              <option value="tourism">Turismo</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!catName.trim()) return;
                const ok = await runPersist(
                  () =>
                    saveItem<Category>(
                      'categories',
                      'categories',
                      {
                        name: catName.trim(),
                        slug: slugify(catName) || `cat-${Date.now()}`,
                        type: catType,
                        active: true,
                        order: state.categories.length + 1,
                        createdAt: new Date().toISOString(),
                      },
                      `Categoria criada: ${catName}`
                    ),
                  'Categoria salva permanentemente!'
                );
                if (ok) setCatName('');
              }}
              className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
            >
              Adicionar Categoria
            </button>
          </div>
          {notice && <p className={noticeClassName}>{notice}</p>}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.categories.map((cat) => (
            <div key={cat.id} className="p-4 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-stone-900">{cat.name}</span>
                <span className="text-stone-500 ml-2">
                  ({cat.type}) · /{cat.slug}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  cat.id &&
                  void runPersist(
                    () => deleteItem('categories', 'categories', cat.id!, `Categoria removida: ${cat.name}`),
                    `Categoria "${cat.name}" removida.`
                  )
                }
                className="p-1.5 text-red-600 hover:bg-red-50 rounded"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. WEB RÁDIO
  // =========================================================================
  if (sectionId === 'radio') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Configuração da Rádio Web</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-stone-600">Nome da Emissora</label>
              <input
                type="text"
                value={radioForm.stationName}
                onChange={(e) => setRadioForm({ ...radioForm, stationName: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-600">Endereço do Streaming</label>
              <input
                type="url"
                value={radioForm.streamUrl}
                onChange={(e) => setRadioForm({ ...radioForm, streamUrl: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-600">Programa Atual</label>
              <input
                type="text"
                value={radioForm.currentProgram || ''}
                onChange={(e) => setRadioForm({ ...radioForm, currentProgram: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-600">Apresentador</label>
              <input
                type="text"
                value={radioForm.currentHost || ''}
                onChange={(e) => setRadioForm({ ...radioForm, currentHost: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
          </div>
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              await runPersist(
                () => saveRadioSettings(radioForm),
                'Configurações da Rádio Web atualizadas no player!'
              );
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            <Save className="w-4 h-4" />
            Salvar Streaming & Emissora
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h2 className="font-editorial text-lg font-bold">Adicionar Programa à Grade</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Nome do Programa"
              value={progForm.title || ''}
              onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Apresentador"
              value={progForm.host || ''}
              onChange={(e) => setProgForm({ ...progForm, host: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Dias (ex: Seg a Sex)"
              value={progForm.days || ''}
              onChange={(e) => setProgForm({ ...progForm, days: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Início (08:00)"
              value={progForm.startTime || ''}
              onChange={(e) => setProgForm({ ...progForm, startTime: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Fim (10:00)"
              value={progForm.endTime || ''}
              onChange={(e) => setProgForm({ ...progForm, endTime: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!progForm.title || !progForm.host) return;
                const ok = await runPersist(
                  () =>
                    saveItem<RadioProgram>(
                      'radio_programs',
                      'radioPrograms',
                      {
                        title: progForm.title!,
                        host: progForm.host!,
                        days: progForm.days || 'Segunda a Sexta',
                        startTime: progForm.startTime || '08:00',
                        endTime: progForm.endTime || '10:00',
                        active: true,
                        createdAt: new Date().toISOString(),
                      },
                      `Programa adicionado: ${progForm.title}`
                    ),
                  'Programa adicionado!'
                );
                if (ok) {
                  setProgForm({ title: '', host: '', days: 'Segunda a Sexta', startTime: '08:00', endTime: '10:00' });
                }
              }}
              className="px-4 py-2 bg-[#205d39] text-white text-xs font-semibold rounded-lg"
            >
              Salvar Programa
            </button>
          </div>
          <div className="divide-y divide-stone-100 pt-2">
            {state.radioPrograms.map((p) => (
              <div key={p.id} className="py-2.5 flex justify-between items-center text-xs">
                <span>
                  <strong>{p.title}</strong> · {p.host} ({p.days} {p.startTime}-{p.endTime})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    p.id &&
                    void runPersist(
                      () => deleteItem('radio_programs', 'radioPrograms', p.id!),
                      `Programa "${p.title}" removido.`
                    )
                  }
                  className="text-red-600"
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. WEB TV
  // =========================================================================
  if (sectionId === 'tv') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Web TV — Cadastrar Vídeo</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Título do vídeo / reportagem *"
              value={videoForm.title || ''}
              onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={videoForm.category}
              onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              <option value="recentes">Vídeos Recentes</option>
              <option value="reportagens">Reportagens</option>
              <option value="entrevistas">Entrevistas</option>
              <option value="programas">Programas</option>
              <option value="ao_vivo">Ao Vivo</option>
              <option value="playlists">Playlists</option>
            </select>
            <input
              type="url"
              placeholder="Link do YouTube (@FolhaSerranaTV)"
              value={videoForm.youtubeUrl || ''}
              onChange={(e) => setVideoForm({ ...videoForm, youtubeUrl: e.target.value })}
              className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <textarea
              rows={3}
              placeholder="Descrição do vídeo..."
              value={videoForm.description || ''}
              onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
              className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <DeviceUploadField
            label="Ou enviar vídeo MP4/WebM direto do dispositivo"
            category="videos"
            accept="video/mp4,video/webm"
            currentUrl={videoForm.videoUrl}
            onUploaded={(url) => setVideoForm({ ...videoForm, videoUrl: url })}
          />
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              if (!videoForm.title) return;
              const ok = await runPersist(
                () =>
                  saveItem<VideoItem>(
                    'videos',
                    'videos',
                    {
                      title: videoForm.title!,
                      description: videoForm.description || '',
                      youtubeUrl: videoForm.youtubeUrl || '',
                      videoUrl: videoForm.videoUrl || '',
                      category: videoForm.category || 'recentes',
                      featured: false,
                      isLive: videoForm.category === 'ao_vivo',
                      views: 0,
                      status: 'published',
                      createdAt: new Date().toISOString(),
                    },
                    `Vídeo publicado: ${videoForm.title}`
                  ),
                'Vídeo publicado na Web TV!'
              );
              if (ok) {
                setVideoForm({ title: '', youtubeUrl: '', category: 'reportagens', description: '' });
              }
            }}
            className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            Publicar na Web TV
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.videos.map((v) => (
            <div key={v.id} className="p-4 flex justify-between items-center text-xs">
              <div>
                <p className="font-bold text-stone-900">{v.title}</p>
                <p className="text-stone-500">{v.category} · {v.youtubeUrl || v.videoUrl}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  v.id &&
                  void runPersist(
                    () => deleteItem('videos', 'videos', v.id!),
                    `Vídeo "${v.title}" excluído.`
                  )
                }
                className="text-red-600"
              >
                Excluir
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 8. REDES SOCIAIS
  // =========================================================================
  if (sectionId === 'redes') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
          <h1 className="font-editorial text-2xl font-bold">Canais Oficiais & Redes Sociais</h1>
          {notice && <p className={noticeClassName}>{notice}</p>}
          <div className="space-y-4">
            {state.socialLinks.map((s) => {
              const draft = socialDrafts[s.id || ''] || { label: s.label, url: s.url };
              return (
                <div key={s.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 border border-stone-200 rounded-xl items-center">
                  <input
                    type="text"
                    value={draft.label}
                    onChange={(e) =>
                      setSocialDrafts((prev) => ({
                        ...prev,
                        [s.id || '']: { ...draft, label: e.target.value },
                      }))
                    }
                    className="md:col-span-3 px-3 py-2 text-xs font-semibold border border-stone-200 rounded-lg"
                  />
                  <input
                    type="url"
                    value={draft.url}
                    onChange={(e) =>
                      setSocialDrafts((prev) => ({
                        ...prev,
                        [s.id || '']: { ...draft, url: e.target.value },
                      }))
                    }
                    className="md:col-span-6 px-3 py-2 text-xs border border-stone-200 rounded-lg font-mono"
                  />
                  <div className="md:col-span-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runPersist(
                          () =>
                            saveItem<SocialLink>(
                              'social_links',
                              'socialLinks',
                              {
                                ...s,
                                label: draft.label.trim() || s.label,
                                url: draft.url.trim() || s.url,
                                updatedAt: new Date().toISOString(),
                              },
                              `Rede social atualizada: ${draft.label}`
                            ),
                          `Canal "${draft.label || s.label}" salvo!`
                        )
                      }
                      className="px-3 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
                    >
                      Salvar
                    </button>
                    {s.id && (
                      <button
                        type="button"
                        onClick={() =>
                          void runPersist(
                            () => deleteItem('social_links', 'socialLinks', s.id!),
                            `Canal "${s.label}" removido.`
                          )
                        }
                        className="px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-stone-200 space-y-3">
            <h2 className="text-sm font-bold text-stone-800">Adicionar Novo Canal / Rede Social</h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <select
                value={newSocialForm.platform}
                onChange={(e) =>
                  setNewSocialForm({ ...newSocialForm, platform: e.target.value as SocialLink['platform'] })
                }
                className="md:col-span-3 px-3 py-2 text-xs border border-stone-200 rounded-lg"
              >
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
                <option value="facebook">Facebook</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="site">Site Oficial</option>
              </select>
              <input
                type="text"
                placeholder="Nome de exibição *"
                value={newSocialForm.label}
                onChange={(e) => setNewSocialForm({ ...newSocialForm, label: e.target.value })}
                className="md:col-span-3 px-3 py-2 text-xs border border-stone-200 rounded-lg"
              />
              <input
                type="url"
                placeholder="URL completa (https://...) *"
                value={newSocialForm.url}
                onChange={(e) => setNewSocialForm({ ...newSocialForm, url: e.target.value })}
                className="md:col-span-4 px-3 py-2 text-xs border border-stone-200 rounded-lg font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newSocialForm.label.trim() || !newSocialForm.url.trim()) return;
                  const ok = await runPersist(
                    () =>
                      saveItem<SocialLink>(
                        'social_links',
                        'socialLinks',
                        {
                          platform: newSocialForm.platform,
                          label: newSocialForm.label.trim(),
                          url: newSocialForm.url.trim(),
                          active: true,
                          updatedAt: new Date().toISOString(),
                        },
                        `Novo canal salvo: ${newSocialForm.label}`
                      ),
                    'Novo canal adicionado!'
                  );
                  if (ok) setNewSocialForm({ label: '', url: '', platform: 'instagram' });
                }}
                className="md:col-span-2 px-3 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
              >
                Adicionar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 9 & 10. EMPRESAS & GUIA COMERCIAL
  // =========================================================================
  if (sectionId === 'empresas' || sectionId === 'guia') {
    const editingCompanyRecord = editingCompanyId
      ? state.companies.find((item) => item.id === editingCompanyId)
      : undefined;

    const sortedCompanies = [...state.companies].sort(
      (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    );

    const activeNicheTemplate = resolveSponsorTemplate({
      category: companyForm.category || BUSINESS_CATEGORIES[0],
      nicheTemplate: companyForm.nicheTemplate,
    });

    const handleLoadNicheStarter = (templateId: SponsorNicheId) => {
      const target = SPONSOR_NICHE_LIST.find((t) => t.id === templateId);
      if (!target) return;
      const stampedItems: CompanyMenuItem[] = target.sampleItems.map((it, idx) => ({
        ...it,
        id: `mitem-${Date.now()}-${idx}`,
      }));
      setCompanyForm((prev) => ({
        ...prev,
        nicheTemplate: target.id,
        menuTitle: prev.menuTitle?.trim() || target.sampleMenuTitle,
        highlights:
          (prev.highlights || []).length > 0 ? prev.highlights : [...target.defaultHighlights],
        menuItems:
          (prev.menuItems || []).length > 0
            ? [...(prev.menuItems || []), ...stampedItems].slice(0, 60)
            : stampedItems,
      }));
      setNoticeIsError(false);
      setNotice(
        `Modelo "${target.shortLabel}" aplicado! Edite nomes, preços, prazos e fotos antes de salvar.`
      );
    };

    const previewCompanyData: Company = {
      id: editingCompanyId || 'preview-company',
      name: companyForm.name?.trim() || 'Nome do Anunciante',
      slug: editingCompanyRecord?.slug || slugify(companyForm.name || 'anunciante'),
      category: companyForm.category || BUSINESS_CATEGORIES[0],
      nicheTemplate: activeNicheTemplate.id,
      address: companyForm.address || '',
      neighborhood: companyForm.neighborhood || 'Centro',
      city: companyForm.city || 'Iracema — CE',
      zipCode: companyForm.zipCode || '',
      reference: companyForm.reference || '',
      latitude: companyForm.latitude ?? -5.8118,
      longitude: companyForm.longitude ?? -38.3072,
      googleMapsUrl: companyForm.googleMapsUrl || '',
      phone: companyForm.phone || '',
      whatsapp: companyForm.whatsapp || '',
      instagram: companyForm.instagram || '',
      hours: companyForm.hours || '',
      description: companyForm.description || '',
      services: companyForm.services || '',
      promotions: companyForm.promotions || '',
      logoUrl: companyForm.logoUrl || '',
      coverUrl: companyForm.coverUrl || '',
      galleryUrls: companyForm.galleryUrls || [],
      videoUrls: companyForm.videoUrls || [],
      highlights: companyForm.highlights || [],
      menuTitle: companyForm.menuTitle || '',
      menuUrl: companyForm.menuUrl || '',
      menuItems: companyForm.menuItems || [],
      isSponsor: Boolean(companyForm.isSponsor),
      status: companyForm.status || 'active',
      featured: Boolean(companyForm.featured),
      createdAt: editingCompanyRecord?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const handleSaveCompany = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!companyForm.name?.trim()) return;
      const cleanName = companyForm.name.trim();
      const nowIso = new Date().toISOString();

      const parsedLat =
        typeof companyForm.latitude === 'number'
          ? companyForm.latitude
          : parseFloat(String(companyForm.latitude || '-5.8118'));
      const parsedLng =
        typeof companyForm.longitude === 'number'
          ? companyForm.longitude
          : parseFloat(String(companyForm.longitude || '-38.3072'));

      const cleanAddress = companyForm.address?.trim() || '';
      const cleanNeighborhood = companyForm.neighborhood?.trim() || '';
      const cleanCity = companyForm.city?.trim() || 'Iracema — CE';
      const cleanZip = companyForm.zipCode?.trim() || '';
      const cleanReference = companyForm.reference?.trim() || '';

      const fullAddressQuery = [cleanAddress, cleanNeighborhood, cleanCity, cleanZip]
        .filter(Boolean)
        .join(', ');

      const computedGoogleMapsUrl =
        companyForm.googleMapsUrl?.trim() ||
        (fullAddressQuery
          ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
              `${cleanName}, ${fullAddressQuery}`
            )}`
          : `https://www.google.com/maps/dir/?api=1&destination=${isNaN(parsedLat) ? -5.8118 : parsedLat},${isNaN(parsedLng) ? -38.3072 : parsedLng}`);

      const cleanGalleryUrls = Array.from(
        new Set(
          (companyForm.galleryUrls || [])
            .map((url) => (typeof url === 'string' ? url.trim() : ''))
            .filter(Boolean)
        )
      ).slice(0, 16);

      const cleanVideoUrls = Array.from(
        new Set(
          (companyForm.videoUrls || [])
            .map((url) => (typeof url === 'string' ? url.trim() : ''))
            .filter(Boolean)
        )
      ).slice(0, 6);

      const cleanHighlights = Array.from(
        new Set(
          (companyForm.highlights || [])
            .map((h) => (typeof h === 'string' ? h.trim().slice(0, 80) : ''))
            .filter(Boolean)
        )
      ).slice(0, 8);

      const cleanMenuItems: CompanyMenuItem[] = (companyForm.menuItems || [])
        .filter((item) => item && item.name && item.name.trim())
        .slice(0, 60)
        .map((item, idx) => ({
          id: item.id || `mitem-${Date.now()}-${idx}`,
          name: item.name.trim().slice(0, 140),
          category: (item.category || '').trim().slice(0, 60),
          description: (item.description || '').trim().slice(0, 300),
          price:
            typeof item.price === 'number' && !isNaN(item.price) && item.price >= 0
              ? item.price
              : 0,
          ...(item.durationOrUnit?.trim()
            ? { durationOrUnit: item.durationOrUnit.trim().slice(0, 80) }
            : {}),
          ...(item.badge?.trim() ? { badge: item.badge.trim().slice(0, 40) } : {}),
          imageUrl: (item.imageUrl || '').trim(),
          available: item.available !== false,
        }));

      const ok = await runPersist(
        () =>
          saveItem<Company>(
            'companies',
            'companies',
            {
              ...(editingCompanyId ? { id: editingCompanyId } : {}),
              name: cleanName,
              slug:
                editingCompanyRecord?.slug ||
                slugify(cleanName) ||
                `empresa-${Date.now()}`,
              category: companyForm.category || 'Serviços',
              nicheTemplate: activeNicheTemplate.id,
              address: cleanAddress,
              neighborhood: cleanNeighborhood,
              city: cleanCity,
              zipCode: cleanZip,
              reference: cleanReference,
              latitude: isNaN(parsedLat) ? -5.8118 : parsedLat,
              longitude: isNaN(parsedLng) ? -38.3072 : parsedLng,
              googleMapsUrl: computedGoogleMapsUrl,
              phone: companyForm.phone?.trim() || '',
              whatsapp: companyForm.whatsapp?.trim() || '',
              instagram: companyForm.instagram?.trim() || '',
              hours: companyForm.hours?.trim() || '',
              description: companyForm.description?.trim() || '',
              services: companyForm.services?.trim() || '',
              promotions: companyForm.promotions?.trim() || '',
              logoUrl: companyForm.logoUrl?.trim() || '',
              coverUrl: companyForm.coverUrl?.trim() || '',
              galleryUrls: cleanGalleryUrls,
              videoUrls: cleanVideoUrls,
              highlights: cleanHighlights,
              menuTitle: companyForm.menuTitle?.trim() || '',
              menuUrl: companyForm.menuUrl?.trim() || '',
              menuItems: cleanMenuItems,
              planId: companyForm.planId || '',
              isSponsor: Boolean(companyForm.isSponsor),
              status: companyForm.status || 'active',
              featured: Boolean(companyForm.featured),
              createdAt: editingCompanyRecord?.createdAt || nowIso,
              updatedAt: nowIso,
            },
            editingCompanyId
              ? `Anunciante atualizado no Guia Comercial: ${cleanName}`
              : `Anunciante cadastrado no Guia Comercial: ${cleanName}`
          ),
        editingCompanyId
          ? `Alterações salvas para "${cleanName}" no Guia Comercial!`
          : `"${cleanName}" publicado no Guia Comercial e na Página Inicial!`
      );

      if (ok) {
        resetCompanyForm();
      }
    };

    return (
      <div className="space-y-6">
        <form
          onSubmit={(e) => void handleSaveCompany(e)}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#006a4f]">
                Vitrine Comercial & Patrocinadores · Página Inicial & /guia-comercial
              </p>
              <h1 className="font-editorial text-2xl font-bold text-[#111111]">
                {editingCompanyId
                  ? `Editar Anunciante: ${editingCompanyRecord?.name || companyForm.name}`
                  : 'Empresas, Anunciantes & Patrocinadores'}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCompanyLivePreview((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#006a4f] text-[#006a4f] rounded-lg text-xs font-semibold hover:bg-emerald-50"
              >
                <Eye className="w-3.5 h-3.5" />
                {showCompanyLivePreview ? 'Ocultar Prévia do Card' : 'Ver Prévia do Card'}
              </button>
              {editingCompanyId && (
                <button
                  type="button"
                  onClick={resetCompanyForm}
                  className="px-3.5 py-2 border border-stone-300 rounded-lg text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Cancelar edição
                </button>
              )}
            </div>
          </div>

          {showCompanyLivePreview && (
            <div className="bg-stone-100 border border-stone-300 rounded-xl p-4 sm:p-5 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
                Prévia em tempo real de como o card aparecerá no portal
              </p>
              <div className="max-w-md">
                <CompanyCard
                  company={previewCompanyData}
                  onSelect={() => {}}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-stone-700">Nome da Empresa *</label>
              <input
                type="text"
                required
                placeholder="Ex: Supermercado Serra Verde ou TechInfo Iracema"
                value={companyForm.name || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Categoria *</label>
              <select
                value={companyForm.category}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  const nextNiche = inferNicheFromCategory(nextCat);
                  setCompanyForm({
                    ...companyForm,
                    category: nextCat,
                    nicheTemplate: nextNiche,
                  });
                }}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Status no Portal</label>
              <select
                value={companyForm.status || 'active'}
                onChange={(e) =>
                  setCompanyForm({
                    ...companyForm,
                    status: e.target.value as Company['status'],
                  })
                }
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg bg-white"
              >
                <option value="active">Ativo e visível</option>
                <option value="pending">Pendente</option>
                <option value="inactive">Oculto</option>
              </select>
            </div>

            {/* Molde Dinâmico por Nicho + Selos de Diferencial */}
            <div className="md:col-span-2 lg:col-span-3 border border-emerald-200 rounded-xl p-4 bg-emerald-50/50 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#006a4f] text-white flex items-center justify-center shrink-0">
                    <NicheIcon niche={activeNicheTemplate.id} className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111111]">
                      Molde Inteligente do Nicho do Anunciante
                    </h3>
                    <p className="text-xs text-stone-700">
                      Adapta automaticamente o card e a vitrine completa (ex.: Cardápio para Restaurantes, Tabela de Serviços para Manutenção de PC/Oficina, Tarifário para Pousadas).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadNicheStarter(activeNicheTemplate.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold rounded-lg transition-colors shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Carregar modelo "{activeNicheTemplate.shortLabel}"
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-stone-700">
                    Escolha o Molde de Exibição
                  </label>
                  <select
                    value={activeNicheTemplate.id}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        nicheTemplate: e.target.value as SponsorNicheId,
                      })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs font-semibold bg-white border border-stone-300 rounded-lg"
                  >
                    {SPONSOR_NICHE_LIST.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700">
                    Selos / Diferenciais rápidos ({(companyForm.highlights || []).length}/8)
                  </label>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="text"
                      placeholder="Ex: Garantia 90 dias, Delivery, Aceita Pix..."
                      value={newCompanyHighlight}
                      onChange={(e) => setNewCompanyHighlight(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = newCompanyHighlight.trim();
                          if (!clean) return;
                          setCompanyForm((prev) => {
                            const list = prev.highlights || [];
                            if (list.includes(clean) || list.length >= 8) return prev;
                            return { ...prev, highlights: [...list, clean] };
                          });
                          setNewCompanyHighlight('');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newCompanyHighlight.trim();
                        if (!clean) return;
                        setCompanyForm((prev) => {
                          const list = prev.highlights || [];
                          if (list.includes(clean) || list.length >= 8) return prev;
                          return { ...prev, highlights: [...list, clean] };
                        });
                        setNewCompanyHighlight('');
                      }}
                      className="px-3 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg shrink-0"
                    >
                      Incluir
                    </button>
                  </div>
                </div>
              </div>

              {(companyForm.highlights || []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(companyForm.highlights || []).map((hl, idx) => (
                    <span
                      key={`${hl}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-emerald-300 text-[#006a4f] text-xs font-semibold rounded-md"
                    >
                      {hl}
                      <button
                        type="button"
                        onClick={() =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            highlights: (prev.highlights || []).filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={`Remover diferencial ${hl}`}
                        className="text-stone-400 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Endereço Completo & Localização Google Maps */}
            <div className="md:col-span-2 lg:col-span-3 border border-stone-200 rounded-xl p-4 bg-stone-50/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-[#ff5200]">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#111111]">
                      Endereço Completo & Localização no Google Maps
                    </h3>
                    <p className="text-xs text-stone-600">
                      Exibido no modal do anunciante com mapa interativo e botão direto de "Traçar Rota no Google Maps".
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCompanyForm((prev) => ({
                      ...prev,
                      city: prev.city || 'Iracema — CE',
                      neighborhood: prev.neighborhood || 'Centro',
                      zipCode: prev.zipCode || '62980-000',
                      latitude: -5.8118,
                      longitude: -38.3072,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-300 hover:border-[#ff5200] hover:text-[#ff5200] text-xs font-semibold rounded-lg text-stone-700 transition-colors shadow-sm"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Coordenadas Padrão de Iracema (-5.8118, -38.3072)
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-stone-700">
                    Logradouro / Rua e Número *
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Rua Raimundo Firmino de Queiroz, 120"
                    value={companyForm.address || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700">
                    Bairro / Distrito
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Centro, Bairro Novo, Bastiões"
                    value={companyForm.neighborhood || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, neighborhood: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700">
                    Cidade — Estado
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Iracema — CE"
                    value={companyForm.city || 'Iracema — CE'}
                    onChange={(e) => setCompanyForm({ ...companyForm, city: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700">
                    CEP
                  </label>
                  <input
                    type="text"
                    placeholder="62980-000"
                    value={companyForm.zipCode || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, zipCode: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="text-xs font-semibold text-stone-700">
                    Ponto de Referência
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Próximo à Praça da Matriz, ao lado da Farmácia Santana"
                    value={companyForm.reference || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, reference: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
                    <span>Latitude GPS</span>
                    <span className="text-[10px] text-stone-500 font-mono">Padrão: -5.8118</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="-5.8118"
                    value={companyForm.latitude ?? ''}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        latitude: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
                    <span>Longitude GPS</span>
                    <span className="text-[10px] text-stone-500 font-mono">Padrão: -38.3072</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="-38.3072"
                    value={companyForm.longitude ?? ''}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        longitude: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-700 flex items-center justify-between">
                    <span>Link Direto de Rota Google Maps</span>
                    <span className="text-[10px] text-stone-500 font-normal">Opcional</span>
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="url"
                      placeholder="https://maps.google.com/?q=..."
                      value={companyForm.googleMapsUrl || ''}
                      onChange={(e) =>
                        setCompanyForm({ ...companyForm, googleMapsUrl: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
                    />
                    {companyForm.googleMapsUrl && (
                      <a
                        href={companyForm.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 border border-stone-200 rounded-lg bg-white hover:bg-stone-50 text-stone-700 shrink-0"
                        title="Testar rota no Google Maps"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Horário de Funcionamento</label>
              <input
                type="text"
                placeholder="Ex: Seg a Sáb · 08h às 18h"
                value={companyForm.hours || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, hours: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">WhatsApp (com DDD)</label>
              <input
                type="text"
                placeholder="5588988222140"
                value={companyForm.whatsapp || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, whatsapp: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Telefone Fixo / Celular</label>
              <input
                type="text"
                placeholder="(88) 9 8822-2140"
                value={companyForm.phone || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Instagram</label>
              <input
                type="text"
                placeholder="@suaempresa"
                value={companyForm.instagram || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, instagram: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label className="text-xs font-semibold text-stone-700">
                Descrição da Empresa
              </label>
              <textarea
                rows={3}
                placeholder="Apresente os diferenciais, produtos e história do anunciante..."
                value={companyForm.description || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, description: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div className="md:col-span-1 lg:col-span-2">
              <label className="text-xs font-semibold text-stone-700">Serviços Oferecidos</label>
              <input
                type="text"
                placeholder="Ex: Entrega grátis, aceitamos Pix, atendimento 24h"
                value={companyForm.services || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, services: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700">Promoções Ativas</label>
              <input
                type="text"
                placeholder="Ex: 15% de desconto à vista"
                value={companyForm.promotions || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, promotions: e.target.value })}
                className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3 border border-stone-200 rounded-xl p-4 bg-stone-50/50">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#111111]">Logotipo da Empresa</p>
                  <p className="text-xs text-stone-600">
                    Envie do celular/PC ou cole o link da logo (exibida inteira sem cortes)
                  </p>
                </div>
                <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-1.5 flex items-center justify-center shrink-0">
                  {companyForm.logoUrl ? (
                    <img
                      src={companyForm.logoUrl}
                      alt="Prévia do logotipo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] font-semibold text-stone-400 text-center">
                      Sem logo
                    </span>
                  )}
                </div>
              </div>
              <input
                type="text"
                placeholder="Link ou caminho da logo (ex: /logos/serra-verde.svg)"
                value={companyForm.logoUrl || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, logoUrl: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              />
              <DeviceUploadField
                label="Upload do Logotipo"
                category="logotipos"
                defaultTargetSize="miniatura"
                maxDataUrlChars={115000}
                currentUrl={companyForm.logoUrl}
                onUploaded={(url) => setCompanyForm({ ...companyForm, logoUrl: url })}
              />
            </div>

            <div className="space-y-3 border border-stone-200 rounded-xl p-4 bg-stone-50/50">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#111111]">Foto de Capa / Fachada</p>
                  <p className="text-xs text-stone-600">
                    Imagem da loja, fachada ou produto principal no card do Guia
                  </p>
                </div>
                {companyForm.coverUrl && (
                  <img
                    src={companyForm.coverUrl}
                    alt="Prévia da capa"
                    referrerPolicy="no-referrer"
                    className="w-20 h-14 rounded-lg object-cover border border-stone-200 shrink-0"
                  />
                )}
              </div>
              <input
                type="text"
                placeholder="Link ou caminho da foto de capa"
                value={companyForm.coverUrl || ''}
                onChange={(e) => setCompanyForm({ ...companyForm, coverUrl: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
              />
              <DeviceUploadField
                label="Upload da Capa / Fachada"
                category="empresas"
                defaultTargetSize="card"
                maxDataUrlChars={115000}
                currentUrl={companyForm.coverUrl}
                onUploaded={(url) => setCompanyForm({ ...companyForm, coverUrl: url })}
              />
            </div>
          </div>

          {/* Galeria de Fotos Extras (Multi-Foto na Vitrine & Card) */}
          <div className="border border-stone-200 rounded-xl p-4 sm:p-5 bg-stone-50/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#006a4f] flex items-center justify-center shrink-0">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    Galeria de Mais Fotos da Empresa ({(companyForm.galleryUrls || []).length}/16)
                  </h3>
                  <p className="text-xs text-stone-600">
                    Adicione fotos extras dos produtos, interior da loja ou pratos. Aparecem em mosaico no card e na galeria ampliada.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-stone-700">
                  Adicionar foto por URL
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="https://... ou /src/assets/images/..."
                    value={newCompanyPhotoUrl}
                    onChange={(e) => setNewCompanyPhotoUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newCompanyPhotoUrl.trim();
                      if (!clean) return;
                      setCompanyForm((prev) => {
                        const existing = prev.galleryUrls || [];
                        if (existing.includes(clean) || existing.length >= 16) return prev;
                        return { ...prev, galleryUrls: [...existing, clean] };
                      });
                      setNewCompanyPhotoUrl('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>
              </div>

              <div>
                <DeviceUploadField
                  label="Enviar nova foto extra do celular/PC"
                  category="galerias"
                  defaultTargetSize="card"
                  maxDataUrlChars={115000}
                  onUploaded={(url) =>
                    setCompanyForm((prev) => {
                      const existing = prev.galleryUrls || [];
                      if (existing.includes(url) || existing.length >= 16) return prev;
                      return { ...prev, galleryUrls: [...existing, url] };
                    })
                  }
                />
              </div>
            </div>

            {(companyForm.galleryUrls || []).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-1">
                {(companyForm.galleryUrls || []).map((photoUrl, idx) => (
                  <div
                    key={`${photoUrl}-${idx}`}
                    className="relative group bg-white border border-stone-200 rounded-lg overflow-hidden"
                  >
                    <img
                      src={photoUrl}
                      alt={`Galeria ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCompanyForm((prev) => ({
                          ...prev,
                          galleryUrls: (prev.galleryUrls || []).filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label={`Remover foto ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Galeria de Vídeos do Anunciante / Patrocinador (Dispositivo Interno ou Link) */}
          <div className="border border-stone-200 rounded-xl p-4 sm:p-5 bg-stone-50/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-[#ff5200] flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    Vídeos da Empresa / Produtos / Serviços ({(companyForm.videoUrls || []).length}/6)
                  </h3>
                  <p className="text-xs text-stone-600">
                    Envie vídeo MP4/WebM do celular ou PC (via Vercel Blob) ou cole links do YouTube, Vimeo ou vídeo MP4 direto.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-stone-700">
                  Adicionar vídeo por link (YouTube, Vimeo ou MP4 direto)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    placeholder="https://youtube.com/watch?v=... ou https://.../video.mp4"
                    value={newCompanyVideoUrl}
                    onChange={(e) => setNewCompanyVideoUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newCompanyVideoUrl.trim();
                      if (!clean) return;
                      setCompanyForm((prev) => {
                        const existing = prev.videoUrls || [];
                        if (existing.includes(clean) || existing.length >= 6) return prev;
                        return { ...prev, videoUrls: [...existing, clean] };
                      });
                      setNewCompanyVideoUrl('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold rounded-lg shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>
              </div>

              <div>
                <DeviceUploadField
                  label="Enviar vídeo do dispositivo interno (MP4 / WebM)"
                  category="videos"
                  accept="video/mp4,video/webm,video/quicktime"
                  helperText="MP4 ou WebM do celular/PC · Armazenamento em nuvem (requer BLOB_READ_WRITE_TOKEN na Vercel)"
                  onUploaded={(url) =>
                    setCompanyForm((prev) => {
                      const existing = prev.videoUrls || [];
                      if (existing.includes(url) || existing.length >= 6) return prev;
                      return { ...prev, videoUrls: [...existing, url] };
                    })
                  }
                />
              </div>
            </div>

            {(companyForm.videoUrls || []).length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                {(companyForm.videoUrls || []).map((vUrl, idx) => {
                  const parsed = parseSponsorVideoUrl(vUrl);
                  return (
                    <div
                      key={`${vUrl}-${idx}`}
                      className="relative bg-white border border-stone-200 rounded-lg overflow-hidden"
                    >
                      <div className="h-32 bg-[#07110b] flex items-center justify-center relative">
                        {parsed?.thumbnailUrl ? (
                          <img
                            src={parsed.thumbnailUrl}
                            alt={`Vídeo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover opacity-80"
                          />
                        ) : parsed?.kind === 'direct' ? (
                          <video
                            src={parsed.url}
                            muted
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center">
                            <Play className="w-4 h-4 fill-[#ff5200] text-[#ff5200]" />
                          </span>
                        </span>
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-stone-700 truncate">
                          {parsed?.label || 'Vídeo'} · {vUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCompanyForm((prev) => ({
                              ...prev,
                              videoUrls: (prev.videoUrls || []).filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label={`Remover vídeo ${idx + 1}`}
                          className="p-1 text-red-600 hover:bg-red-50 rounded shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Seção Dinâmica do Nicho: Cardápio / Tabela de Serviços / Catálogo */}
          <div className="border border-stone-200 rounded-xl p-4 sm:p-5 bg-stone-50/60 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-[#ff5200] flex items-center justify-center shrink-0">
                  <NicheIcon niche={activeNicheTemplate.id} className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    {activeNicheTemplate.sectionTitle} ({(companyForm.menuItems || []).length})
                  </h3>
                  <p className="text-xs text-stone-600">
                    {activeNicheTemplate.sectionSubtitle} — cada item gera um botão direto de “{activeNicheTemplate.itemCtaLabel}” no WhatsApp.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-stone-700">
                  Título da Seção ({activeNicheTemplate.shortLabel})
                </label>
                <input
                  type="text"
                  placeholder={activeNicheTemplate.sampleMenuTitle}
                  value={companyForm.menuTitle || ''}
                  onChange={(e) => setCompanyForm({ ...companyForm, menuTitle: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-700">
                  Link Externo / PDF de {activeNicheTemplate.shortLabel} (Opcional)
                </label>
                <input
                  type="url"
                  placeholder="https://... (se possuir PDF ou link externo)"
                  value={companyForm.menuUrl || ''}
                  onChange={(e) => setCompanyForm({ ...companyForm, menuUrl: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg"
                />
              </div>
            </div>

            {/* Criador Inline de Item / Serviço */}
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#006a4f]">
                  {editingMenuDraftId
                    ? `Editar ${activeNicheTemplate.itemNoun}`
                    : `Adicionar ${activeNicheTemplate.itemNoun}`}
                </p>
                {editingMenuDraftId && (
                  <button
                    type="button"
                    onClick={resetCompanyMenuDraft}
                    className="text-xs font-semibold text-stone-600 hover:underline"
                  >
                    Cancelar edição do item
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-stone-700">
                    Nome ({activeNicheTemplate.itemNoun})
                  </label>
                  <input
                    type="text"
                    placeholder={activeNicheTemplate.itemNamePlaceholder}
                    value={companyMenuDraft.name}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, name: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-stone-700">Categoria</label>
                  <input
                    type="text"
                    list="niche-suggested-categories"
                    placeholder={activeNicheTemplate.suggestedCategories[0] || 'Geral'}
                    value={companyMenuDraft.category}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, category: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                  <datalist id="niche-suggested-categories">
                    {activeNicheTemplate.suggestedCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-stone-700">Valor / Preço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00 (0 = Sob consulta)"
                    value={companyMenuDraft.price}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, price: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-stone-700">
                    {activeNicheTemplate.unitFieldLabel}
                  </label>
                  <input
                    type="text"
                    placeholder={activeNicheTemplate.unitPlaceholder}
                    value={companyMenuDraft.durationOrUnit}
                    onChange={(e) =>
                      setCompanyMenuDraft({
                        ...companyMenuDraft,
                        durationOrUnit: e.target.value,
                      })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-stone-700">
                    Selo de Destaque (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder={activeNicheTemplate.badgePlaceholder}
                    value={companyMenuDraft.badge}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, badge: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[11px] font-semibold text-stone-700">
                    Descrição / Detalhes / O que está incluso
                  </label>
                  <input
                    type="text"
                    placeholder={activeNicheTemplate.itemDescPlaceholder}
                    value={companyMenuDraft.description}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, description: e.target.value })
                    }
                    className="w-full mt-1 px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4 space-y-2">
                  <label className="text-[11px] font-semibold text-stone-700">
                    Foto do Item / Serviço (URL ou Upload do Dispositivo)
                  </label>
                  <input
                    type="text"
                    placeholder="Cole a URL da foto ou envie abaixo"
                    value={companyMenuDraft.imageUrl}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, imageUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-stone-200 rounded-lg"
                  />
                  <DeviceUploadField
                    label={`Foto (${activeNicheTemplate.itemNoun})`}
                    category="cardapios"
                    defaultTargetSize="miniatura"
                    maxDataUrlChars={80000}
                    currentUrl={companyMenuDraft.imageUrl}
                    onUploaded={(url) =>
                      setCompanyMenuDraft((prev) => ({ ...prev, imageUrl: url }))
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={companyMenuDraft.available}
                    onChange={(e) =>
                      setCompanyMenuDraft({ ...companyMenuDraft, available: e.target.checked })
                    }
                  />
                  Disponível para solicitação
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const cleanItemName = companyMenuDraft.name.trim();
                    if (!cleanItemName) return;
                    const parsedPrice = parseFloat(companyMenuDraft.price.replace(',', '.')) || 0;
                    const nextItem: CompanyMenuItem = {
                      id: editingMenuDraftId || `mitem-${Date.now()}`,
                      name: cleanItemName,
                      category:
                        companyMenuDraft.category.trim() ||
                        activeNicheTemplate.suggestedCategories[0] ||
                        'Geral',
                      description: companyMenuDraft.description.trim(),
                      price: Math.max(0, parsedPrice),
                      ...(companyMenuDraft.durationOrUnit.trim()
                        ? { durationOrUnit: companyMenuDraft.durationOrUnit.trim() }
                        : {}),
                      ...(companyMenuDraft.badge.trim()
                        ? { badge: companyMenuDraft.badge.trim() }
                        : {}),
                      imageUrl: companyMenuDraft.imageUrl.trim(),
                      available: companyMenuDraft.available,
                    };
                    setCompanyForm((prev) => {
                      const current = prev.menuItems || [];
                      if (editingMenuDraftId) {
                        return {
                          ...prev,
                          menuItems: current.map((it) =>
                            it.id === editingMenuDraftId ? nextItem : it
                          ),
                        };
                      }
                      return {
                        ...prev,
                        menuItems: [...current, nextItem].slice(0, 60),
                      };
                    });
                    resetCompanyMenuDraft();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingMenuDraftId
                    ? 'Atualizar na Lista'
                    : `Adicionar em ${activeNicheTemplate.shortLabel}`}
                </button>
              </div>
            </div>

            {(companyForm.menuItems || []).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(companyForm.menuItems || []).map((item, idx) => (
                  <div
                    key={item.id || `${item.name}-${idx}`}
                    className="bg-white border border-stone-200 rounded-lg p-3 flex items-start gap-3 justify-between"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-md object-cover border border-stone-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase text-[#006a4f]">
                            {item.category || 'Geral'} ·{' '}
                            {item.available !== false ? 'Disponível' : 'Pausado'}
                          </span>
                          {item.badge && (
                            <span className="px-1.5 py-0.5 bg-orange-100 text-[#c83e00] text-[9px] font-bold uppercase rounded">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-[#111111] truncate">{item.name}</p>
                        {item.durationOrUnit && (
                          <p className="text-[10px] text-stone-600 truncate">
                            {item.durationOrUnit}
                          </p>
                        )}
                        <p className="text-xs font-mono font-bold text-[#ff5200]">
                          {item.price > 0
                            ? item.price.toLocaleString('pt-BR', {
                                style: 'currency',
                                currency: 'BRL',
                              })
                            : 'Sob consulta'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMenuDraftId(item.id);
                          setCompanyMenuDraft({
                            name: item.name,
                            category: item.category || 'Destaques',
                            price: item.price ? String(item.price) : '',
                            durationOrUnit: item.durationOrUnit || '',
                            badge: item.badge || '',
                            description: item.description || '',
                            imageUrl: item.imageUrl || '',
                            available: item.available !== false,
                          });
                        }}
                        title="Editar item"
                        className="p-1.5 text-stone-600 hover:text-[#006a4f] hover:bg-stone-100 rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            menuItems: (prev.menuItems || []).filter((_, i) => i !== idx),
                          }))
                        }
                        title="Remover item"
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-stone-200">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(companyForm.featured)}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, featured: e.target.checked })
                  }
                />
                Destacar na Página Inicial
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#006a4f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(companyForm.isSponsor)}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, isSponsor: e.target.checked })
                  }
                />
                <Award className="w-3.5 h-3.5 text-[#ff5200]" />
                Exibir selo Patrocinador Oficial
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
            >
              <Save className="w-4 h-4" />
              {editingCompanyId ? 'Salvar Alterações da Empresa' : 'Cadastrar Empresa no Guia'}
            </button>
          </div>

          {notice && <p className="text-xs text-[#006a4f] font-semibold">{notice}</p>}
        </form>

        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#111111]">
                Anunciantes Cadastrados ({sortedCompanies.length})
              </h2>
              <p className="text-xs text-stone-600">
                Empresas marcadas como Ativas aparecem na Página Inicial e em /guia-comercial.
              </p>
            </div>
          </div>

          {sortedCompanies.length === 0 ? (
            <p className="text-sm text-stone-600 py-6 text-center">
              Nenhuma empresa cadastrada ainda. Use o formulário acima para adicionar a primeira.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedCompanies.map((c) => (
                <div
                  key={c.id || c.slug}
                  className={`p-4 border rounded-xl flex flex-col justify-between gap-3 ${
                    editingCompanyId === c.id
                      ? 'border-[#006a4f] bg-emerald-50/40'
                      : c.status === 'active'
                      ? 'border-stone-200 bg-white'
                      : 'border-stone-200 bg-stone-50 opacity-80'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-1.5 flex items-center justify-center shrink-0">
                      {c.logoUrl ? (
                        <img
                          src={c.logoUrl}
                          alt={`Logo ${c.name}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="font-editorial text-lg font-bold text-[#006a4f]">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
                          {c.category}
                        </span>
                        {c.featured && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 bg-orange-100 text-[#ff5200] rounded">
                            <Star className="w-2.5 h-2.5 fill-[#ff5200]" />
                            Destaque
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            c.status === 'active'
                              ? 'bg-emerald-100 text-emerald-900'
                              : c.status === 'pending'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-stone-200 text-stone-700'
                          }`}
                        >
                          {c.status === 'active'
                            ? 'Ativo'
                            : c.status === 'pending'
                            ? 'Pendente'
                            : 'Oculto'}
                        </span>
                        {c.isSponsor && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#07110b] text-emerald-200 rounded">
                            <Award className="w-2.5 h-2.5 text-[#ff5200]" />
                            Patrocinador
                          </span>
                        )}
                      </div>

                      <h3 className="font-editorial text-base font-bold text-[#111111] truncate">
                        {c.name}
                      </h3>
                      <p className="text-xs text-stone-600 truncate">
                        {[c.address, c.whatsapp || c.phone].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-[11px] font-semibold text-[#006a4f]">
                        {(c.galleryUrls?.length || 0) + (c.coverUrl ? 1 : 0)} fotos ·{' '}
                        {c.videoUrls?.length || 0} vídeos ·{' '}
                        {c.menuItems?.length || 0} itens ({resolveSponsorTemplate(c).shortLabel})
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditCompany(c)}
                        className="px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runPersist(
                            () =>
                              saveItem<Company>(
                                'companies',
                                'companies',
                                {
                                  ...c,
                                  featured: !c.featured,
                                  updatedAt: new Date().toISOString(),
                                },
                                `Destaque alterado: ${c.name}`
                              ),
                            c.featured
                              ? `"${c.name}" removido dos destaques da capa.`
                              : `"${c.name}" destacado na Página Inicial!`
                          )
                        }
                        className="px-2.5 py-1.5 border border-stone-200 hover:bg-stone-50 text-xs font-medium rounded-lg text-stone-700"
                      >
                        {c.featured ? 'Tirar Destaque' : 'Destacar na Home'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runPersist(
                            () =>
                              saveItem<Company>(
                                'companies',
                                'companies',
                                {
                                  ...c,
                                  status: c.status === 'active' ? 'inactive' : 'active',
                                  updatedAt: new Date().toISOString(),
                                },
                                `Visibilidade alterada: ${c.name}`
                              ),
                            c.status === 'active'
                              ? `"${c.name}" ocultado do site público.`
                              : `"${c.name}" ativado no Guia Comercial!`
                          )
                        }
                        className="px-2.5 py-1.5 border border-stone-200 hover:bg-stone-50 text-xs font-medium rounded-lg text-stone-700"
                      >
                        {c.status === 'active' ? 'Ocultar' : 'Ativar'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        if (!c.id) return;
                        const ok = await runPersist(
                          () =>
                            deleteItem(
                              'companies',
                              'companies',
                              c.id!,
                              `Empresa removida do Guia Comercial: ${c.name}`
                            ),
                          `"${c.name}" removido do Guia Comercial.`
                        );
                        if (ok && editingCompanyId === c.id) resetCompanyForm();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg"
                      title="Remover empresa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 11. TURISMO
  // =========================================================================
  if (sectionId === 'turismo') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Turismo de Iracema & Região</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Nome do atrativo / local *"
              value={tourForm.name || ''}
              onChange={(e) => setTourForm({ ...tourForm, name: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={tourForm.category}
              onChange={(e) => setTourForm({ ...tourForm, category: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              {['Serra', 'Açude', 'Balneário', 'Trilha', 'Comunidade', 'Evento', 'Cultura'].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                )
              )}
            </select>
            <textarea
              rows={3}
              placeholder="Descrição do atrativo..."
              value={tourForm.description || ''}
              onChange={(e) => setTourForm({ ...tourForm, description: e.target.value })}
              className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <DeviceUploadField
            label="Foto do Atrativo Turístico"
            category="turismo"
            currentUrl={tourForm.imageUrl}
            onUploaded={(url) => setTourForm({ ...tourForm, imageUrl: url })}
          />
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              if (!tourForm.name) return;
              const ok = await runPersist(
                () =>
                  saveItem<TourismSpot>('tourism', 'tourism', {
                    name: tourForm.name!,
                    category: tourForm.category || 'Serra',
                    location: tourForm.location || 'Iracema — CE',
                    description: tourForm.description,
                    imageUrl: tourForm.imageUrl,
                    status: 'active',
                    createdAt: new Date().toISOString(),
                  }),
                'Ponto turístico adicionado!'
              );
              if (ok) setTourForm({ name: '', category: 'Serra', description: '' });
            }}
            className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            Salvar Atrativo
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.tourism.map((t) => (
            <div key={t.id} className="p-4 flex justify-between items-center text-xs">
              <span>
                <strong>{t.name}</strong> · {t.category}
              </span>
              <button
                type="button"
                onClick={() =>
                  t.id &&
                  void runPersist(
                    () => deleteItem('tourism', 'tourism', t.id!),
                    `Atrativo "${t.name}" excluído.`
                  )
                }
                className="text-red-600"
              >
                Excluir
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 12 & 13. RESTAURANTES & CARDÁPIOS
  // =========================================================================
  if (sectionId === 'restaurantes' || sectionId === 'cardapios') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">
            {sectionId === 'cardapios' ? 'Cardápios Digitais' : 'Restaurantes & Pousadas'}
          </h1>
          {sectionId === 'restaurantes' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Nome do Restaurante ou Pousada *"
                  value={restForm.name || ''}
                  onChange={(e) => setRestForm({ ...restForm, name: e.target.value })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
                <select
                  value={restForm.type}
                  onChange={(e) => setRestForm({ ...restForm, type: e.target.value as any })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                >
                  {['Restaurante', 'Lanchonete', 'Pousada', 'Bar', 'Café'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="WhatsApp (para pedidos)"
                  value={restForm.whatsapp || ''}
                  onChange={(e) => setRestForm({ ...restForm, whatsapp: e.target.value })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Endereço / Horário"
                  value={restForm.address || ''}
                  onChange={(e) => setRestForm({ ...restForm, address: e.target.value })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
              </div>
              <DeviceUploadField
                label="Foto do Estabelecimento"
                category="restaurantes"
                currentUrl={restForm.imageUrl}
                onUploaded={(url) => setRestForm({ ...restForm, imageUrl: url })}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!restForm.name) return;
                  const ok = await runPersist(
                    () =>
                      saveItem<Restaurant>('restaurants', 'restaurants', {
                        name: restForm.name!,
                        type: restForm.type || 'Restaurante',
                        whatsapp: restForm.whatsapp,
                        address: restForm.address,
                        imageUrl: restForm.imageUrl,
                        status: 'active',
                        createdAt: new Date().toISOString(),
                      }),
                    'Estabelecimento salvo!'
                  );
                  if (ok) {
                    setRestForm({ name: '', type: 'Restaurante', whatsapp: '', address: '' });
                  }
                }}
                className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
              >
                Salvar Estabelecimento
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <select
                  value={menuForm.restaurantId || ''}
                  onChange={(e) => setMenuForm({ ...menuForm, restaurantId: e.target.value })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                >
                  {state.restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Nome do prato / combo *"
                  value={menuForm.name || ''}
                  onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Preço (R$)"
                  value={menuForm.price || ''}
                  onChange={(e) => setMenuForm({ ...menuForm, price: Number(e.target.value) })}
                  className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Descrição dos ingredientes"
                  value={menuForm.description || ''}
                  onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                  className="md:col-span-3 px-3 py-2 text-sm border border-stone-200 rounded-lg"
                />
              </div>
              <DeviceUploadField
                label="Foto do Prato"
                category="cardapios"
                defaultTargetSize="card"
                currentUrl={menuForm.imageUrl}
                onUploaded={(url) => setMenuForm({ ...menuForm, imageUrl: url })}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!menuForm.name || !menuForm.restaurantId) return;
                  const ok = await runPersist(
                    () =>
                      saveItem<MenuItem>('menus', 'menus', {
                        restaurantId: menuForm.restaurantId!,
                        name: menuForm.name!,
                        price: Number(menuForm.price || 0),
                        description: menuForm.description,
                        imageUrl: menuForm.imageUrl,
                        isCombo: Boolean(menuForm.isCombo),
                        available: true,
                        createdAt: new Date().toISOString(),
                      }),
                    'Item adicionado ao cardápio!'
                  );
                  if (ok) setMenuForm({ ...menuForm, name: '', price: 0, description: '' });
                }}
                className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
              >
                Adicionar Item ao Cardápio
              </button>
            </>
          )}
          {notice && <p className={noticeClassName}>{notice}</p>}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {sectionId === 'restaurantes'
            ? state.restaurants.map((r) => (
                <div key={r.id} className="p-4 flex justify-between items-center text-xs gap-3">
                  <div>
                    <p className="font-bold text-stone-900">
                      {r.name} · {r.type}
                    </p>
                    <p className="text-stone-500">
                      {r.address || 'Iracema — CE'} · {r.status === 'active' ? 'Ativo' : 'Oculto'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runPersist(
                          () =>
                            saveItem<Restaurant>('restaurants', 'restaurants', {
                              ...r,
                              status: r.status === 'active' ? 'pending' : 'active',
                            }),
                          `"${r.name}" ${r.status === 'active' ? 'ocultado' : 'ativado'}.`
                        )
                      }
                      className="px-2.5 py-1 border border-stone-200 rounded text-stone-700"
                    >
                      {r.status === 'active' ? 'Ocultar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        r.id &&
                        void runPersist(
                          () => deleteItem('restaurants', 'restaurants', r.id!),
                          `"${r.name}" excluído.`
                        )
                      }
                      className="text-red-600 font-semibold"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))
            : state.menus.map((m) => (
                <div key={m.id} className="p-4 flex justify-between items-center text-xs gap-3">
                  <div>
                    <p className="font-bold text-stone-900">
                      {m.name} · R$ {Number(m.price || 0).toFixed(2).replace('.', ',')}
                    </p>
                    <p className="text-stone-500">
                      {state.restaurants.find((r) => r.id === m.restaurantId)?.name || 'Restaurante'} ·{' '}
                      {m.available ? 'Disponível' : 'Indisponível'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runPersist(
                          () =>
                            saveItem<MenuItem>('menus', 'menus', {
                              ...m,
                              available: !m.available,
                            }),
                          `Item "${m.name}" atualizado.`
                        )
                      }
                      className="px-2.5 py-1 border border-stone-200 rounded text-stone-700"
                    >
                      {m.available ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        m.id &&
                        void runPersist(
                          () => deleteItem('menus', 'menus', m.id!),
                          `Item "${m.name}" excluído do cardápio.`
                        )
                      }
                      className="text-red-600 font-semibold"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 14 & 15. EMPREGOS & CURRÍCULOS
  // =========================================================================
  if (sectionId === 'empregos' || sectionId === 'curriculos') {
    if (sectionId === 'curriculos') {
      return (
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Currículos Cadastrados (LGPD)</h1>
          <p className="text-xs text-stone-500">
            Acesso restrito administrativo. Dados pessoais protegidos contra exposição pública.
          </p>
          {state.resumes.length === 0 ? (
            <p className="text-xs text-stone-500 py-8 text-center">
              Nenhum currículo salvo no banco de dados ainda.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {state.resumes.map((r) => (
                <div key={r.id} className="py-3 flex justify-between text-xs">
                  <div>
                    <p className="font-bold">{r.fullName}</p>
                    <p className="text-stone-500">
                      {r.city} · {r.objective || 'Objetivo não informado'}
                    </p>
                  </div>
                  <span className="text-stone-400">
                    {new Date(r.createdAt).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    const resetJobEditor = () => {
      setEditingJobId(null);
      setJobForm({
        title: '',
        company: '',
        city: 'Iracema — CE',
        type: 'CLT',
        salary: '',
        description: '',
        requirements: '',
        contact: '',
        deadline: '',
      });
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-editorial text-2xl font-bold">
              {editingJobId ? 'Editar Vaga de Emprego' : 'Publicar Vaga de Emprego'}
            </h1>
            {editingJobId && (
              <button
                type="button"
                onClick={resetJobEditor}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
              >
                Cancelar edição
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Cargo / Título da Vaga *"
              value={jobForm.title || ''}
              onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Empresa contratante *"
              value={jobForm.company || ''}
              onChange={(e) => setJobForm({ ...jobForm, company: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={jobForm.type}
              onChange={(e) => setJobForm({ ...jobForm, type: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              {['CLT', 'Temporário', 'Estágio', 'Autônomo', 'PJ'].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Cidade"
              value={jobForm.city || ''}
              onChange={(e) => setJobForm({ ...jobForm, city: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Salário / Benefícios"
              value={jobForm.salary || ''}
              onChange={(e) => setJobForm({ ...jobForm, salary: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Contato / WhatsApp / E-mail"
              value={jobForm.contact || ''}
              onChange={(e) => setJobForm({ ...jobForm, contact: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Requisitos (opcional)"
              value={jobForm.requirements || ''}
              onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
              className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Prazo de inscrição (opcional)"
              value={jobForm.deadline || ''}
              onChange={(e) => setJobForm({ ...jobForm, deadline: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Descrição das atividades"
              value={jobForm.description || ''}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              className="md:col-span-3 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              if (!jobForm.title || !jobForm.company) return;
              const existing = editingJobId
                ? state.jobs.find((j) => j.id === editingJobId)
                : undefined;
              const ok = await runPersist(
                () =>
                  saveItem<JobVacancy>(
                    'job_vacancies',
                    'jobs',
                    {
                      ...(editingJobId ? { id: editingJobId } : {}),
                      title: jobForm.title!,
                      company: jobForm.company!,
                      city: jobForm.city || 'Iracema — CE',
                      type: jobForm.type || 'CLT',
                      salary: jobForm.salary,
                      description: jobForm.description,
                      requirements: jobForm.requirements,
                      contact: jobForm.contact,
                      deadline: jobForm.deadline,
                      status: existing?.status || 'active',
                      views: existing?.views ?? 0,
                      applicationsCount: existing?.applicationsCount ?? 0,
                      createdAt: existing?.createdAt || new Date().toISOString(),
                    },
                    editingJobId ? `Vaga atualizada: ${jobForm.title}` : `Vaga publicada: ${jobForm.title}`
                  ),
                editingJobId ? 'Vaga atualizada!' : 'Vaga publicada!'
              );
              if (ok) resetJobEditor();
            }}
            className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            {editingJobId ? 'Salvar Alterações da Vaga' : 'Publicar Vaga'}
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.jobs.map((j) => (
            <div
              key={j.id}
              className="p-4 flex flex-wrap justify-between items-center gap-3 text-xs"
            >
              <div>
                <p>
                  <strong>{j.title}</strong> · {j.company} ({j.city})
                </p>
                <p className="text-stone-500">
                  {j.type} · Status: <strong>{j.status === 'active' ? 'Ativa' : 'Encerrada'}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingJobId(j.id || null);
                    setJobForm({ ...j });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-2.5 py-1 bg-[#006a4f] text-white rounded font-semibold"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runPersist(
                      () =>
                        saveItem<JobVacancy>('job_vacancies', 'jobs', {
                          ...j,
                          status: j.status === 'active' ? 'closed' : 'active',
                        }),
                      `Vaga "${j.title}" atualizada.`
                    )
                  }
                  className="px-2.5 py-1 border border-stone-200 rounded text-stone-700"
                >
                  {j.status === 'active' ? 'Encerrar' : 'Reativar'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    j.id &&
                    void runPersist(
                      () => deleteItem('job_vacancies', 'jobs', j.id!),
                      `Vaga "${j.title}" excluída.`
                    )
                  }
                  className="text-red-600 font-semibold"
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 16. CLASSIFICADOS
  // =========================================================================
  if (sectionId === 'classificados') {
    const resetClassEditor = () => {
      setEditingClassId(null);
      setClassForm({
        title: '',
        category: 'Produtos',
        price: '',
        city: 'Iracema — CE',
        description: '',
        contact: '',
        imageUrl: '',
      });
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-editorial text-2xl font-bold">
              {editingClassId ? 'Editar Classificado' : 'Classificados'}
            </h1>
            {editingClassId && (
              <button
                type="button"
                onClick={resetClassEditor}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
              >
                Cancelar edição
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Título do anúncio *"
              value={classForm.title || ''}
              onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={classForm.category}
              onChange={(e) => setClassForm({ ...classForm, category: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              {[
                'Imóveis',
                'Veículos',
                'Agronegócio',
                'Casa e escritório',
                'Produtos',
                'Serviços',
                'Oportunidades',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Valor (ex: R$ 8.500 ou Sob consulta)"
              value={classForm.price || ''}
              onChange={(e) => setClassForm({ ...classForm, price: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Cidade (ex: Iracema — CE)"
              value={classForm.city || ''}
              onChange={(e) => setClassForm({ ...classForm, city: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Contato / WhatsApp"
              value={classForm.contact || ''}
              onChange={(e) => setClassForm({ ...classForm, contact: e.target.value })}
              className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Descrição do classificado (opcional)"
              value={classForm.description || ''}
              onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
              className="md:col-span-3 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <DeviceUploadField
            label="Foto do Classificado"
            category="publicidade"
            currentUrl={classForm.imageUrl}
            onUploaded={(url) => setClassForm({ ...classForm, imageUrl: url })}
          />
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              if (!classForm.title) return;
              const existing = editingClassId
                ? state.classifieds.find((c) => c.id === editingClassId)
                : undefined;
              const ok = await runPersist(
                () =>
                  saveItem<ClassifiedAd>(
                    'classifieds',
                    'classifieds',
                    {
                      ...(editingClassId ? { id: editingClassId } : {}),
                      title: classForm.title!,
                      category: classForm.category || 'Produtos',
                      price: classForm.price,
                      city: classForm.city || 'Iracema — CE',
                      description: classForm.description,
                      contact: classForm.contact,
                      imageUrl: classForm.imageUrl,
                      status: existing?.status || 'active',
                      createdAt: existing?.createdAt || new Date().toISOString(),
                    },
                    editingClassId
                      ? `Classificado atualizado: ${classForm.title}`
                      : `Classificado publicado: ${classForm.title}`
                  ),
                editingClassId ? 'Classificado atualizado!' : 'Classificado publicado!'
              );
              if (ok) resetClassEditor();
            }}
            className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            {editingClassId ? 'Salvar Alterações do Classificado' : 'Publicar Classificado'}
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.classifieds.map((c) => (
            <div
              key={c.id}
              className="p-4 flex flex-wrap justify-between items-center gap-3 text-xs"
            >
              <div>
                <p>
                  <strong>{c.title}</strong> · {c.category} {c.price ? `· ${c.price}` : ''}
                </p>
                <p className="text-stone-500">
                  {c.city || 'Iracema — CE'} · Status:{' '}
                  <strong>{c.status === 'active' ? 'Ativo' : 'Encerrado'}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(c.id || null);
                    setClassForm({ ...c });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-2.5 py-1 bg-[#006a4f] text-white rounded font-semibold"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runPersist(
                      () =>
                        saveItem<ClassifiedAd>('classifieds', 'classifieds', {
                          ...c,
                          status: c.status === 'active' ? 'sold' : 'active',
                        }),
                      `Classificado "${c.title}" atualizado.`
                    )
                  }
                  className="px-2.5 py-1 border border-stone-200 rounded text-stone-700"
                >
                  {c.status === 'active' ? 'Marcar vendido' : 'Reativar'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    c.id &&
                    void runPersist(
                      () => deleteItem('classifieds', 'classifieds', c.id!),
                      `Classificado "${c.title}" excluído.`
                    )
                  }
                  className="text-red-600 font-semibold"
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 17 & 18. BANNERS & PUBLICIDADE
  // =========================================================================
  if (sectionId === 'banners' || sectionId === 'publicidade') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Banners & Publicidade</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Título da Campanha *"
              value={bannerForm.title || ''}
              onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={bannerForm.slot}
              onChange={(e) => setBannerForm({ ...bannerForm, slot: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              <option value="topo">Topo do Portal</option>
              <option value="meio">Meio da Página Inicial</option>
              <option value="lateral">Barra Lateral</option>
              <option value="rodape">Acima do Rodapé</option>
              <option value="mobile">Mobile</option>
            </select>
            <input
              type="url"
              placeholder="URL de destino (https://...)"
              value={bannerForm.targetUrl || ''}
              onChange={(e) => setBannerForm({ ...bannerForm, targetUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <DeviceUploadField
            label="Arte do Banner (selecionar do dispositivo)"
            category="banners"
            defaultTargetSize="capa"
            currentUrl={bannerForm.imageUrl}
            onUploaded={(url) => setBannerForm({ ...bannerForm, imageUrl: url })}
          />
          {notice && <p className={noticeClassName}>{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              if (!bannerForm.title) return;
              const ok = await runPersist(
                () =>
                  saveItem<Banner>('banners', 'banners', {
                    title: bannerForm.title!,
                    slot: bannerForm.slot || 'topo',
                    advertiser: bannerForm.advertiser || 'Anunciante Regional',
                    targetUrl: bannerForm.targetUrl,
                    imageUrl: bannerForm.imageUrl,
                    impressions: 0,
                    clicks: 0,
                    active: true,
                    createdAt: new Date().toISOString(),
                  }),
                'Banner ativado no portal!'
              );
              if (ok) setBannerForm({ title: '', slot: 'topo', targetUrl: '', imageUrl: '' });
            }}
            className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            Ativar Banner
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.banners.map((b) => (
            <div key={b.id} className="p-4 flex justify-between items-center text-xs">
              <span>
                <strong>{b.title}</strong> · Posição: {b.slot} · Cliques: {b.clicks}
              </span>
              <button
                type="button"
                onClick={() =>
                  b.id &&
                  void runPersist(
                    () => deleteItem('banners', 'banners', b.id!),
                    `Banner "${b.title}" excluído.`
                  )
                }
                className="text-red-600"
              >
                Excluir
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 19, 20, 21. PLANOS, ASSINATURAS, PAGAMENTOS
  // =========================================================================
  if (sectionId === 'planos' || sectionId === 'assinaturas' || sectionId === 'pagamentos') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">
            {sectionId === 'planos'
              ? 'Planos Comerciais'
              : sectionId === 'assinaturas'
              ? 'Assinaturas Ativas'
              : 'Pagamentos & Faturamento'}
          </h1>

          {sectionId === 'planos' && (() => {
            const cycleLabels: Record<Plan['billingCycle'], string> = {
              monthly: 'Mensal (/mês)',
              quarterly: 'Trimestral (/trimestre)',
              annual: 'Anual (/ano)',
              one_time: 'Pagamento Único',
            };

            const resetPlanEditor = () => {
              setEditingPlanId(null);
              setPlanForm({
                name: '',
                price: '99',
                billingCycle: 'monthly',
                order: String(state.plans.length + 1),
                description: '',
                featuresText: '',
                highlighted: false,
                active: true,
              });
            };

            const startEditPlan = (pl: Plan) => {
              setEditingPlanId(pl.id || null);
              setPlanForm({
                name: pl.name,
                price: String(pl.price),
                billingCycle: pl.billingCycle,
                order: String(pl.order),
                description: pl.description || '',
                featuresText: (pl.features || []).join('\n'),
                highlighted: Boolean(pl.highlighted),
                active: pl.active,
              });
            };

            const handleSavePlan = async (e: React.FormEvent) => {
              e.preventDefault();
              const cleanName = planForm.name.trim().slice(0, 80);
              if (cleanName.length < 2) {
                flash('Informe o nome do plano (mínimo 2 caracteres).');
                return;
              }
              const parsedPrice = Math.max(0, Number(String(planForm.price).replace(',', '.')) || 0);
              const parsedOrder = Math.max(1, Number(planForm.order) || 1);
              const features = planForm.featuresText
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .slice(0, 20);
              const slug = slugify(cleanName) || `plano-${Date.now()}`;

              const payload: Plan = {
                ...(editingPlanId ? { id: editingPlanId } : {}),
                name: cleanName,
                slug: slug.length >= 2 ? slug.slice(0, 80) : `plano-${Date.now()}`,
                price: Number(parsedPrice.toFixed(2)),
                billingCycle: planForm.billingCycle,
                description: planForm.description.trim().slice(0, 600),
                features,
                active: planForm.active,
                highlighted: planForm.highlighted,
                order: parsedOrder,
              };

              try {
                await saveItem<Plan>(
                  'plans',
                  'plans',
                  payload,
                  editingPlanId ? `Plano editado: ${cleanName}` : `Plano criado: ${cleanName}`
                );
                flash(
                  editingPlanId
                    ? `Plano "${cleanName}" atualizado e publicado em /anuncie!`
                    : `Plano "${cleanName}" criado com sucesso!`
                );
                resetPlanEditor();
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Erro ao salvar plano comercial.');
              }
            };

            const sortedPlans = [...state.plans].sort((a, b) => a.order - b.order);

            return (
              <div className="space-y-6">
                <form
                  onSubmit={(e) => void handleSavePlan(e)}
                  className="bg-stone-50 border border-stone-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-editorial text-lg font-bold text-[#222222]">
                      {editingPlanId ? `Editando Plano: ${planForm.name}` : 'Novo Plano Comercial'}
                    </h2>
                    {editingPlanId && (
                      <button
                        type="button"
                        onClick={resetPlanEditor}
                        className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
                      >
                        Cancelar edição
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-stone-700">Nome do Plano *</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Destaque"
                        value={planForm.name}
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700">Valor (R$) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={planForm.price}
                        onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700">Cobrança</label>
                      <select
                        value={planForm.billingCycle}
                        onChange={(e) =>
                          setPlanForm({
                            ...planForm,
                            billingCycle: e.target.value as Plan['billingCycle'],
                          })
                        }
                        className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                      >
                        <option value="monthly">Mensal (/mês)</option>
                        <option value="quarterly">Trimestral (/trimestre)</option>
                        <option value="annual">Anual (/ano)</option>
                        <option value="one_time">Pagamento Único</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700">Ordem de Exibição</label>
                      <input
                        type="number"
                        min="1"
                        value={planForm.order}
                        onChange={(e) => setPlanForm({ ...planForm, order: e.target.value })}
                        className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-700">Descrição Resumida</label>
                    <input
                      type="text"
                      placeholder="Ex: Visibilidade ampliada com banner rotativo e promoções."
                      value={planForm.description}
                      onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                      className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-700">
                      Benefícios incluídos (um benefício por linha)
                    </label>
                    <textarea
                      rows={4}
                      placeholder={'Página própria no Guia Comercial\nBanner em páginas internas\nInserções na Rádio Web'}
                      value={planForm.featuresText}
                      onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                      className="w-full mt-1 px-3 py-2 text-sm bg-white border border-stone-200 rounded-lg"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-stone-700">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planForm.active}
                        onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })}
                      />
                      Plano ativo e visível em /anuncie
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planForm.highlighted}
                        onChange={(e) =>
                          setPlanForm({ ...planForm, highlighted: e.target.checked })
                        }
                      />
                      Destacar como Plano Recomendado
                    </label>
                  </div>

                  {notice && <p className={noticeClassName}>{notice}</p>}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
                    >
                      <Save className="w-4 h-4" />
                      {editingPlanId ? 'Salvar Alterações do Plano' : 'Criar Novo Plano'}
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sortedPlans.map((pl) => (
                    <div
                      key={pl.id || pl.slug}
                      className={`p-5 border rounded-xl flex flex-col justify-between gap-4 ${
                        editingPlanId === pl.id
                          ? 'border-[#205d39] bg-emerald-50/40'
                          : pl.active
                          ? 'border-stone-200 bg-white'
                          : 'border-stone-200 bg-stone-50 opacity-75'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                              Ordem #{pl.order} · {cycleLabels[pl.billingCycle]}
                            </span>
                            <h3 className="font-editorial text-lg font-bold text-[#222222]">
                              {pl.name}
                            </h3>
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              pl.active
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-stone-200 text-stone-700'
                            }`}
                          >
                            {pl.active ? 'Ativo' : 'Oculto'}
                          </span>
                        </div>

                        <p className="text-2xl font-bold text-[#006a4f] tabular-nums">
                          R$ {pl.price.toFixed(2).replace('.', ',')}
                        </p>
                        {pl.description && (
                          <p className="text-xs text-stone-600">{pl.description}</p>
                        )}
                        {(pl.features || []).length > 0 && (
                          <ul className="space-y-1 pt-2 border-t border-stone-100 text-xs text-stone-700">
                            {(pl.features || []).map((feat, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <Check className="w-3.5 h-3.5 text-[#205d39] shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => startEditPlan(pl)}
                          className="px-3 py-1.5 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
                        >
                          Editar Plano
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void runPersist(
                                () =>
                                  saveItem<Plan>(
                                    'plans',
                                    'plans',
                                    { ...pl, active: !pl.active },
                                    `Plano ${pl.name} ${pl.active ? 'desativado' : 'ativado'}`
                                  ),
                                `Plano "${pl.name}" ${pl.active ? 'ocultado' : 'ativado'} com sucesso!`
                              )
                            }
                            className="px-2.5 py-1.5 border border-stone-200 hover:bg-stone-50 text-xs font-medium rounded-lg text-stone-700"
                          >
                            {pl.active ? 'Ocultar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (pl.id) {
                                const ok = await runPersist(
                                  () => deleteItem('plans', 'plans', pl.id!, `Plano excluído: ${pl.name}`),
                                  `Plano "${pl.name}" removido.`
                                );
                                if (ok && editingPlanId === pl.id) resetPlanEditor();
                              }
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                            title="Excluir plano"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {sectionId === 'assinaturas' && (
            <p className="text-xs text-stone-600">
              {state.subscriptions.length === 0
                ? 'Nenhuma assinatura registrada ainda. Contratações confirmadas pelo checkout aparecem aqui.'
                : `${state.subscriptions.length} assinatura(s) registrada(s).`}
            </p>
          )}

          {sectionId === 'pagamentos' && (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-[#006a4f]">
                    PIX Ativo no Portal (/anuncie): {resolvePixKey(state.settings.pixKey)} ·{' '}
                    {resolvePixHolder(state.settings.pixHolder)}
                  </p>
                  <p className="text-stone-600 mt-0.5">
                    Altere chave e titular em “30. Configurações Gerais”. {state.commercialLeads.length} solicitação(ões) de contratação no CRM.
                  </p>
                </div>
              </div>
              <p className="text-xs text-stone-600">
                Pagamentos verificados via webhook seguro (`/api/payments/webhook`). Nenhum pagamento simulado é exibido.
              </p>
              {state.payments.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-stone-200 rounded-xl text-xs text-stone-500">
                  Nenhuma transação financeira registrada até o momento.
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {state.payments.map((p) => (
                    <div key={p.id} className="py-3 flex justify-between text-xs">
                      <span>
                        <strong>{p.companyName}</strong> · {p.method.toUpperCase()}
                      </span>
                      <span className="tabular-nums font-bold">
                        R$ {p.amount.toFixed(2)} ({p.status})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 22 & 23. CLIENTES & CRM COMERCIAL
  // =========================================================================
  if (sectionId === 'clientes' || sectionId === 'crm') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">CRM Comercial & Prospecção</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Empresa *"
              value={leadForm.companyName || ''}
              onChange={(e) => setLeadForm({ ...leadForm, companyName: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Contato *"
              value={leadForm.contactName || ''}
              onChange={(e) => setLeadForm({ ...leadForm, contactName: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={leadForm.stage}
              onChange={(e) => setLeadForm({ ...leadForm, stage: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              <option value="prospeccao">Prospecção</option>
              <option value="visita">Visita</option>
              <option value="proposta">Proposta Enviada</option>
              <option value="negociacao">Negociação</option>
              <option value="fechado">Fechado</option>
              <option value="perdido">Perdido</option>
            </select>
            <input
              type="text"
              placeholder="WhatsApp / Telefone"
              value={leadForm.phone || ''}
              onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Plano de Interesse"
              value={leadForm.interestedPlan || ''}
              onChange={(e) => setLeadForm({ ...leadForm, interestedPlan: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                if (!leadForm.companyName || !leadForm.contactName) return;
                const ok = await runPersist(
                  () =>
                    saveItem<CommercialLead>('commercial_leads', 'commercialLeads', {
                      companyName: leadForm.companyName!,
                      contactName: leadForm.contactName!,
                      phone: leadForm.phone,
                      interestedPlan: leadForm.interestedPlan,
                      stage: leadForm.stage || 'prospeccao',
                      notes: leadForm.notes,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    }),
                  'Lead adicionado ao CRM!'
                );
                if (ok) setLeadForm({ companyName: '', contactName: '', phone: '', stage: 'prospeccao' });
              }}
              className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
            >
              Adicionar Lead
            </button>
          </div>
          {notice && <p className={noticeClassName}>{notice}</p>}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.commercialLeads.map((l) => (
            <div key={l.id} className="p-4 flex justify-between items-center text-xs">
              <div>
                <p className="font-bold">
                  {l.companyName} — {l.contactName}
                </p>
                <p className="text-stone-500">
                  Etapa: <strong className="uppercase">{l.stage}</strong> · {l.interestedPlan} · {l.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  l.id &&
                  void runPersist(
                    () => deleteItem('commercial_leads', 'commercialLeads', l.id!),
                    'Lead removido.'
                  )
                }
                className="text-red-600"
              >
                Excluir
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 24. USUÁRIOS & PERMISSÕES
  // =========================================================================
  if (sectionId === 'usuarios') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <h1 className="font-editorial text-2xl font-bold">Usuários & Níveis de Acesso (RBAC)</h1>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Nome completo"
              value={userForm.name}
              onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="email"
              placeholder="E-mail"
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={userForm.role}
              onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              {['SUPERADMINISTRADOR', 'EDITOR', 'JORNALISTA', 'COMERCIAL', 'ANUNCIANTE'].map(
                (r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                )
              )}
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!userForm.name || !userForm.email) return;
                const ok = await runPersist(
                  () =>
                    saveItem<UserProfile>('users', 'users', {
                      uid: `usr-${Date.now()}`,
                      name: userForm.name,
                      email: userForm.email,
                      role: userForm.role,
                      active: true,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    }),
                  'Perfil de usuário salvo!'
                );
                if (ok) setUserForm({ name: '', email: '', role: 'JORNALISTA' });
              }}
              className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
            >
              Adicionar Usuário
            </button>
          </div>
          {notice && <p className={noticeClassName}>{notice}</p>}
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.users.map((u) => (
            <div key={u.id} className="p-4 flex justify-between items-center text-xs">
              <span>
                <strong>{u.name}</strong> ({u.email}) — {u.role}
              </span>
              <button
                type="button"
                onClick={() =>
                  u.id &&
                  void runPersist(
                    () => deleteItem('users', 'users', u.id!),
                    `Usuário "${u.name}" removido.`
                  )
                }
                className="text-red-600"
              >
                Remover
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // A VOZ DO POVO — ÁREA DEDICADA DE APROVAÇÃO E MODERAÇÃO
  // =========================================================================
  if (sectionId === 'voz-do-povo') {
    const vozAll = [...state.comments]
      .filter((c) => c.newsId === 'voz-do-povo')
      .sort(
        (a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)
      );
    const vozPending = vozAll.filter((c) => c.status === 'pending');
    const vozApproved = vozAll.filter((c) => c.status === 'approved');
    const vozRejected = vozAll.filter((c) => c.status === 'rejected');
    const visibleList =
      vozModFilter === 'pending'
        ? vozPending
        : vozModFilter === 'approved'
        ? vozApproved
        : vozModFilter === 'rejected'
        ? vozRejected
        : vozAll;

    const statusBadge = (status: CommentItem['status']) => {
      if (status === 'approved') {
        return (
          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold text-[10px] uppercase">
            Aprovada no mural
          </span>
        );
      }
      if (status === 'rejected') {
        return (
          <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[10px] uppercase">
            Reprovada (oculta)
          </span>
        );
      }
      return (
        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px] uppercase">
          Aguardando aprovação
        </span>
      );
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-editorial text-2xl font-bold text-[#222222]">
              A Voz do Povo — Aprovação & Moderação
            </h1>
            <p className="text-xs text-stone-600 max-w-2xl">
              Toda mensagem enviada pelos moradores chega aqui como <strong>pendente</strong>. Ao{' '}
              <strong>Aprovar</strong>, ela vai imediatamente para o Mural público. Ao{' '}
              <strong>Reprovar</strong>, ela permanece oculta do site.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={vozRefreshing}
              onClick={async () => {
                setVozRefreshing(true);
                try {
                  await refreshAdminData(true);
                } finally {
                  setVozRefreshing(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 text-xs font-semibold rounded-lg hover:bg-stone-50 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${vozRefreshing ? 'animate-spin' : ''}`} />
              Atualizar fila
            </button>
            <button
              type="button"
              onClick={() => setVozShowPublishForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {vozShowPublishForm ? 'Fechar formulário' : 'Publicar direto no mural'}
            </button>
          </div>
        </div>

        {/* Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setVozModFilter('pending')}
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              vozModFilter === 'pending'
                ? 'border-amber-400 ring-2 ring-amber-100'
                : 'border-stone-200 hover:border-amber-300'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Aguardando aprovação
            </p>
            <p className="text-3xl font-extrabold text-[#222222] tabular-nums mt-1">
              {vozPending.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setVozModFilter('approved')}
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              vozModFilter === 'approved'
                ? 'border-emerald-500 ring-2 ring-emerald-100'
                : 'border-stone-200 hover:border-emerald-300'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#006a4f]">
              Aprovadas no mural público
            </p>
            <p className="text-3xl font-extrabold text-[#222222] tabular-nums mt-1">
              {vozApproved.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setVozModFilter('rejected')}
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              vozModFilter === 'rejected'
                ? 'border-red-400 ring-2 ring-red-100'
                : 'border-stone-200 hover:border-red-300'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">
              Reprovadas (ocultas)
            </p>
            <p className="text-3xl font-extrabold text-[#222222] tabular-nums mt-1">
              {vozRejected.length}
            </p>
          </button>
        </div>

        {/* Optional direct publish by Admin */}
        {vozShowPublishForm && (
          <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
            <h2 className="font-editorial text-lg font-bold text-[#222222]">
              Publicar Mensagem Oficial no Mural (já aprovada)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Nome do cidadão ou morador *"
                value={vozAdminAuthor}
                onChange={(e) => setVozAdminAuthor(e.target.value)}
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
              <select
                value={vozAdminType}
                onChange={(e) => setVozAdminType(e.target.value as any)}
                className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
              >
                {(['Elogio', 'Denúncia', 'Sugestão', 'Flagrante', 'Relato'] as const).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                placeholder="Mensagem para exibição no Mural da comunidade *"
                value={vozAdminContent}
                onChange={(e) => setVozAdminContent(e.target.value)}
                className="md:col-span-2 px-3 py-2 text-sm border border-stone-200 rounded-lg"
              />
              <div className="md:col-span-2 flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-stone-300 rounded-lg bg-stone-50 hover:border-[#006a4f] cursor-pointer font-semibold text-stone-700">
                  <Camera className="w-3.5 h-3.5 text-[#006a4f]" />
                  <span>
                    {vozAdminFile
                      ? `Anexo: ${vozAdminFile.name}`
                      : 'Anexar foto, vídeo, áudio ou PDF (opcional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*,audio/*,application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && f.size > 25 * 1024 * 1024) {
                        setVozAdminFile(null);
                        return;
                      }
                      setVozAdminFile(f);
                    }}
                  />
                </label>
                {vozAdminFile && (
                  <button
                    type="button"
                    onClick={() => setVozAdminFile(null)}
                    className="text-red-700 hover:underline font-semibold"
                  >
                    Remover anexo
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={vozAdminUploading}
              onClick={async () => {
                if (!vozAdminContent.trim()) return;
                let uploadedUrl: string | undefined;
                let uploadedName: string | undefined;
                if (vozAdminFile) {
                  setVozAdminUploading(true);
                  try {
                    const safeName = vozAdminFile.name
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .replace(/[^a-zA-Z0-9._-]+/g, '-')
                      .slice(0, 90);
                    const blob = await upload(
                      `folha-serrana/voz-do-povo/${Date.now()}-${safeName || 'anexo'}`,
                      vozAdminFile,
                      { access: 'public', handleUploadUrl: '/api/voz-do-povo/upload' }
                    );
                    uploadedUrl = blob.url;
                    uploadedName = vozAdminFile.name.slice(0, 180);
                  } catch {
                    setVozAdminUploading(false);
                    return;
                  } finally {
                    setVozAdminUploading(false);
                  }
                }
                const ok = await runPersist(
                  () =>
                    saveItem<CommentItem>(
                      'comments',
                      'comments',
                      {
                        newsId: 'voz-do-povo',
                        authorName: vozAdminAuthor.trim() || 'Comunidade de Iracema',
                        messageType: vozAdminType,
                        content: vozAdminContent.trim(),
                        ...(uploadedName ? { mediaName: uploadedName } : {}),
                        ...(uploadedUrl ? { mediaUrl: uploadedUrl } : {}),
                        status: 'approved',
                        createdAt: new Date().toISOString(),
                      },
                      `Mensagem publicada na Voz do Povo (${vozAdminType})`
                    ),
                  'Participação aprovada e publicada diretamente no Mural!'
                );
                if (ok) {
                  setVozAdminAuthor('');
                  setVozAdminContent('');
                  setVozAdminFile(null);
                  setVozShowPublishForm(false);
                  setVozModFilter('approved');
                }
              }}
              className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg disabled:opacity-60"
            >
              {vozAdminUploading ? 'Enviando anexo...' : 'Aprovar e Publicar no Mural'}
            </button>
          </div>
        )}

        {notice && <p className={noticeClassName}>{notice}</p>}

        {/* Filter tabs */}
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
            {(
              [
                { id: 'pending', label: `Pendentes (${vozPending.length})` },
                { id: 'approved', label: `Aprovadas (${vozApproved.length})` },
                { id: 'rejected', label: `Reprovadas (${vozRejected.length})` },
                { id: 'all', label: `Todas (${vozAll.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVozModFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  vozModFilter === tab.id
                    ? 'bg-[#006a4f] text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {visibleList.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-500">
              {vozModFilter === 'pending'
                ? 'Nenhuma mensagem aguardando aprovação no momento.'
                : vozModFilter === 'approved'
                ? 'Nenhuma mensagem aprovada no mural ainda.'
                : vozModFilter === 'rejected'
                ? 'Nenhuma mensagem reprovada.'
                : 'Nenhuma participação recebida ainda.'}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleList.map((c) => (
                <div
                  key={c.id}
                  className="border border-stone-200 rounded-xl p-4 bg-stone-50/50 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-2 flex-1 min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#222222]">{c.authorName}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#006a4f] font-semibold">
                        {c.messageType || 'Relato'}
                      </span>
                      {statusBadge(c.status)}
                      <span className="text-stone-500 tabular-nums">
                        {c.createdAt ? new Date(c.createdAt).toLocaleString('pt-BR') : ''}
                      </span>
                    </div>
                    <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-wrap">
                      “{c.content}”
                    </p>
                    {(c.mediaUrl || c.mediaName) && (
                      <div className="max-w-lg pt-1">
                        <VozMediaViewer
                          mediaUrl={c.mediaUrl}
                          mediaName={c.mediaName}
                          variant="admin"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
                    {c.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runPersist(
                            () =>
                              saveItem(
                                'comments',
                                'comments',
                                { ...c, status: 'approved' },
                                `Voz do Povo aprovada (${c.authorName})`
                              ),
                            'Mensagem aprovada! Ela já está visível no Mural público.'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#006a4f] hover:bg-[#205d39] text-white text-xs font-bold rounded-lg transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Aprovar e Publicar
                      </button>
                    )}
                    {c.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() =>
                          void runPersist(
                            () =>
                              saveItem(
                                'comments',
                                'comments',
                                { ...c, status: 'rejected' },
                                `Voz do Povo reprovada (${c.authorName})`
                              ),
                            'Mensagem reprovada e mantida fora do Mural público.'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold rounded-lg transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reprovar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        c.id &&
                        void runPersist(
                          () => deleteItem('comments', 'comments', c.id!, 'Voz do Povo excluída'),
                          'Mensagem excluída permanentemente.'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 25. COMENTÁRIOS & MODERAÇÃO DE NOTÍCIAS
  // =========================================================================
  if (sectionId === 'comentarios') {
    const allSorted = [...state.comments].sort(
      (a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)
    );
    const pendingList = allSorted.filter((c) => c.status === 'pending');
    const approvedList = allSorted.filter((c) => c.status === 'approved');
    const rejectedList = allSorted.filter((c) => c.status === 'rejected');
    const visibleComments =
      commentModFilter === 'pending'
        ? pendingList
        : commentModFilter === 'approved'
        ? approvedList
        : commentModFilter === 'rejected'
        ? rejectedList
        : allSorted;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-editorial text-2xl font-bold">
                Moderação de Comentários
              </h1>
              <p className="text-xs text-stone-500">
                Gerencie comentários de matérias e participações. Para gerenciar exclusivamente o
                mural da comunidade, acesse <strong>A Voz do Povo</strong> no menu lateral.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshAdminData(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-200 text-xs font-semibold rounded-lg hover:bg-stone-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-3">
            {(
              [
                { id: 'all', label: `Todas (${allSorted.length})` },
                { id: 'pending', label: `Pendentes (${pendingList.length})` },
                { id: 'approved', label: `Aprovadas (${approvedList.length})` },
                { id: 'rejected', label: `Reprovadas (${rejectedList.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCommentModFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  commentModFilter === tab.id
                    ? 'bg-[#006a4f] text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {notice && <p className={noticeClassName}>{notice}</p>}

          {visibleComments.length === 0 ? (
            <p className="text-xs text-stone-500 py-8 text-center">
              Nenhuma participação encontrada neste filtro.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {visibleComments.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex flex-wrap justify-between items-center gap-3 text-xs"
                >
                  <div className="space-y-1 max-w-2xl">
                    <p className="font-bold flex flex-wrap items-center gap-1.5">
                      <span>{c.authorName}</span>
                      {c.newsId === 'voz-do-povo' && (
                        <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-[#006a4f] rounded">
                          Voz do Povo{c.messageType ? ` · ${c.messageType}` : ''}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded uppercase text-[10px] font-bold ${
                          c.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-900'
                            : c.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {c.status === 'approved'
                          ? 'Aprovado'
                          : c.status === 'rejected'
                          ? 'Reprovado'
                          : 'Pendente'}
                      </span>
                    </p>
                    <p className="text-stone-700">{c.content}</p>
                    {(c.mediaUrl || c.mediaName) && (
                      <div className="max-w-md pt-1">
                        <VozMediaViewer
                          mediaUrl={c.mediaUrl}
                          mediaName={c.mediaName}
                          variant="admin"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void runPersist(
                          () => saveItem('comments', 'comments', { ...c, status: 'approved' }),
                          'Comentário aprovado e visível no portal!'
                        )
                      }
                      className="px-3 py-1 bg-emerald-100 text-emerald-900 rounded font-semibold"
                    >
                      Aprovar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runPersist(
                          () => saveItem('comments', 'comments', { ...c, status: 'rejected' }),
                          'Comentário reprovado e ocultado do site.'
                        )
                      }
                      className="px-3 py-1 bg-amber-100 text-amber-900 rounded font-semibold"
                    >
                      Reprovar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        c.id &&
                        void runPersist(
                          () => deleteItem('comments', 'comments', c.id!),
                          'Comentário excluído.'
                        )
                      }
                      className="px-3 py-1 bg-red-100 text-red-800 rounded font-semibold"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 26. UTILIDADE PÚBLICA
  // =========================================================================
  if (sectionId === 'utilidade') {
    const resetServiceEditor = () => {
      setEditingServiceId(null);
      setServiceForm({
        name: '',
        category: 'Órgão Público',
        phone: '',
        address: '',
        hours: '',
        notes: '',
        mapUrl: '',
        isEmergency: false,
      });
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-editorial text-2xl font-bold">
              {editingServiceId
                ? 'Editar Serviço / Emergência'
                : 'Utilidade Pública & Emergências 24h'}
            </h1>
            {editingServiceId && (
              <button
                type="button"
                onClick={resetServiceEditor}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline"
              >
                Cancelar edição
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Nome do Órgão / Serviço *"
              value={serviceForm.name || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <select
              value={serviceForm.category}
              onChange={(e) => setServiceForm({ ...serviceForm, category: e.target.value as any })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            >
              {[
                'Hospital',
                'Escola',
                'Farmácia',
                'Órgão Público',
                'Segurança',
                'Comunicado',
                'Telefone Útil',
              ].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Telefone (ex: 192 ou (88) ...)"
              value={serviceForm.phone || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, phone: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Endereço / Local"
              value={serviceForm.address || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, address: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="text"
              placeholder="Horário de funcionamento"
              value={serviceForm.hours || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, hours: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="url"
              placeholder="Link do Google Maps (https://...)"
              value={serviceForm.mapUrl || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, mapUrl: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Descrição / Observações ao cidadão"
              value={serviceForm.notes || ''}
              onChange={(e) => setServiceForm({ ...serviceForm, notes: e.target.value })}
              className="md:col-span-3 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(serviceForm.isEmergency)}
              onChange={(e) =>
                setServiceForm({ ...serviceForm, isEmergency: e.target.checked })
              }
            />
            Exibir no bloco “Emergências e serviços essenciais (24h)”
          </label>
          {notice && <p className={noticeClassName}>{notice}</p>}
          <div>
            <button
              type="button"
              onClick={async () => {
                if (!serviceForm.name) return;
                const existing = editingServiceId
                  ? state.publicServices.find((s) => s.id === editingServiceId)
                  : undefined;
                const ok = await runPersist(
                  () =>
                    saveItem<PublicService>(
                      'public_services',
                      'publicServices',
                      {
                        ...(editingServiceId ? { id: editingServiceId } : {}),
                        name: serviceForm.name!,
                        category: serviceForm.category || 'Órgão Público',
                        phone: serviceForm.phone,
                        address: serviceForm.address,
                        hours: serviceForm.hours,
                        notes: serviceForm.notes,
                        mapUrl: serviceForm.mapUrl,
                        isEmergency: Boolean(serviceForm.isEmergency),
                        active: existing?.active ?? true,
                        createdAt: existing?.createdAt || new Date().toISOString(),
                      },
                      editingServiceId
                        ? `Serviço atualizado: ${serviceForm.name}`
                        : `Serviço adicionado: ${serviceForm.name}`
                    ),
                  editingServiceId ? 'Serviço atualizado!' : 'Serviço público adicionado!'
                );
                if (ok) resetServiceEditor();
              }}
              className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
            >
              {editingServiceId ? 'Salvar Alterações do Serviço' : 'Salvar Serviço'}
            </button>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
          {state.publicServices.map((s) => (
            <div
              key={s.id}
              className="p-4 flex flex-wrap justify-between items-center gap-3 text-xs"
            >
              <div>
                <p>
                  <strong>{s.name}</strong> · {s.category}{' '}
                  {s.phone ? `(${s.phone})` : ''}{' '}
                  {s.isEmergency && (
                    <span className="ml-1 px-2 py-0.5 bg-emerald-100 text-[#006a4f] rounded font-bold">
                      24h Essencial
                    </span>
                  )}
                </p>
                <p className="text-stone-500">
                  {s.address || 'Iracema — CE'} · {s.active ? 'Ativo' : 'Oculto'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingServiceId(s.id || null);
                    setServiceForm({ ...s });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-2.5 py-1 bg-[#006a4f] text-white rounded font-semibold"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runPersist(
                      () =>
                        saveItem<PublicService>('public_services', 'publicServices', {
                          ...s,
                          active: !s.active,
                        }),
                      `Serviço "${s.name}" ${s.active ? 'ocultado' : 'ativado'}.`
                    )
                  }
                  className="px-2.5 py-1 border border-stone-200 rounded text-stone-700"
                >
                  {s.active ? 'Ocultar' : 'Ativar'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    s.id &&
                    void runPersist(
                      () => deleteItem('public_services', 'publicServices', s.id!),
                      `Serviço "${s.name}" excluído.`
                    )
                  }
                  className="text-red-600 font-semibold"
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 27. INTELIGÊNCIA ARTIFICIAL
  // =========================================================================
  if (sectionId === 'ia') {
    const runAi = async () => {
      if (!aiInput.trim()) return;
      setAiBusy(true);
      try {
        const res = await fetch('/api/ai/editorial', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminSession?.token || ''}`,
          },
          body: JSON.stringify({ task: aiTask, input: aiInput }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao processar IA.');
        setAiOutput(data.text || JSON.stringify(data.result, null, 2));
      } catch (err) {
        setAiOutput(err instanceof Error ? err.message : 'Erro na IA.');
      } finally {
        setAiBusy(false);
      }
    };

    return (
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#ff5200]" />
          <h1 className="font-editorial text-2xl font-bold">
            Central de Inteligência Artificial
          </h1>
        </div>
        <p className="text-xs text-stone-500">
          Produção de textos comerciais, descrições de vídeos para @FolhaSerranaTV, mensagens de CRM, SEO e revisão jornalística.
        </p>

        <select
          value={aiTask}
          onChange={(e) => setAiTask(e.target.value as any)}
          className="px-3 py-2 text-sm border border-stone-200 rounded-lg bg-stone-50"
        >
          <option value="commercial_copy">Texto comercial para Guia / Anúncio</option>
          <option value="crm_message">Mensagem comercial WhatsApp (CRM)</option>
          <option value="video_desc">Descrição de vídeo YouTube @FolhaSerranaTV</option>
          <option value="seo">Títulos e Metadados SEO</option>
          <option value="correct">Correção ortográfica</option>
          <option value="rewrite">Reescrita jornalística</option>
        </select>

        <textarea
          rows={5}
          placeholder="Descreva os dados reais do cliente, vídeo ou texto..."
          value={aiInput}
          onChange={(e) => setAiInput(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
        />

        <button
          type="button"
          disabled={aiBusy}
          onClick={() => void runAi()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg disabled:opacity-60"
        >
          {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Gerar com IA
        </button>

        {aiOutput && (
          <pre className="p-4 bg-stone-50 border border-stone-200 rounded-xl text-xs whitespace-pre-wrap font-sans">
            {aiOutput}
          </pre>
        )}
      </div>
    );
  }

  // =========================================================================
  // 28. SEO
  // =========================================================================
  if (sectionId === 'seo') {
    return (
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <h1 className="font-editorial text-2xl font-bold">SEO & Indexação</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-stone-600">Google Analytics ID (GA4)</label>
            <input
              type="text"
              placeholder="G-XXXXXXXXXX"
              value={settingsForm.gaMeasurementId || ''}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, gaMeasurementId: e.target.value })
              }
              className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-stone-600">
              Google Search Console Verification
            </label>
            <input
              type="text"
              value={settingsForm.searchConsoleCode || ''}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, searchConsoleCode: e.target.value })
              }
              className="w-full mt-1 px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-3 text-xs pt-2">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 bg-stone-100 rounded-lg font-semibold hover:bg-stone-200"
          >
            Visualizar /sitemap.xml
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 bg-stone-100 rounded-lg font-semibold hover:bg-stone-200"
          >
            Visualizar /robots.txt
          </a>
        </div>
        {notice && <p className={noticeClassName}>{notice}</p>}
        <button
          type="button"
          onClick={async () => {
            await runPersist(
              () => saveSettings(settingsForm),
              'Configurações de SEO salvas!'
            );
          }}
          className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
        >
          Salvar SEO
        </button>
      </div>
    );
  }

  // =========================================================================
  // 30. CONFIGURAÇÕES GERAIS
  // =========================================================================
  if (sectionId === 'configuracoes') {
    return (
      <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <h1 className="font-editorial text-2xl font-bold">Configurações Gerais do Portal</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Nome do Portal
            </label>
            <input
              type="text"
              placeholder="Nome do Portal"
              value={settingsForm.siteName}
              onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Slogan</label>
            <input
              type="text"
              placeholder="Slogan"
              value={settingsForm.slogan}
              onChange={(e) => setSettingsForm({ ...settingsForm, slogan: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              WhatsApp oficial
            </label>
            <input
              type="text"
              placeholder="WhatsApp oficial"
              value={settingsForm.whatsapp || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              E-mail oficial
            </label>
            <input
              type="email"
              placeholder="E-mail oficial"
              value={settingsForm.email || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Chave PIX (CPF / CNPJ / Celular / Aleatória)
            </label>
            <input
              type="text"
              placeholder="43468730306"
              value={settingsForm.pixKey ?? resolvePixKey(settingsForm.pixKey)}
              onChange={(e) => setSettingsForm({ ...settingsForm, pixKey: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Titular da Chave PIX
            </label>
            <input
              type="text"
              placeholder="Francisco Bezerra Filho"
              value={settingsForm.pixHolder ?? resolvePixHolder(settingsForm.pixHolder)}
              onChange={(e) => setSettingsForm({ ...settingsForm, pixHolder: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Cota Vercel Blob (MB)
            </label>
            <input
              type="number"
              placeholder="Cota Vercel Blob (MB)"
              value={settingsForm.blobQuotaMb || 1024}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, blobQuotaMb: Number(e.target.value) })
              }
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
        </div>
        <DeviceUploadField
          label="Logotipo Institucional"
          category="logotipos"
          defaultTargetSize="miniatura"
          currentUrl={settingsForm.logoUrl}
          onUploaded={(url) => setSettingsForm({ ...settingsForm, logoUrl: url })}
        />
        {notice && <p className={noticeClassName}>{notice}</p>}
        <button
          type="button"
          onClick={async () => {
            await runPersist(
              () =>
                saveSettings({
                  ...settingsForm,
                  pixKey: resolvePixKey(settingsForm.pixKey),
                  pixHolder: resolvePixHolder(settingsForm.pixHolder),
                }),
              'Configurações gerais e chave PIX aplicadas ao site!'
            );
          }}
          className="px-5 py-2.5 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
        >
          Salvar Configurações
        </button>
      </div>
    );
  }

  // =========================================================================
  // 31. SEGURANÇA & BACKUP
  // =========================================================================
  if (sectionId === 'seguranca') {
    const handleBackupDownload = () => {
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        portal: 'Folha Serrana TV',
        data: state,
      };
      const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-folha-serrana-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      void logAudit('Backup JSON exportado', 'seguranca', 'Exportação completa dos dados do portal.');
    };

    return (
      <div className="space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#205d39]" />
            <h1 className="font-editorial text-2xl font-bold">Segurança & Alteração de Senha</h1>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <input
              type="password"
              placeholder="Senha atual"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
            <input
              type="password"
              placeholder="Nova senha (mín. 6 caracteres)"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="px-3 py-2 text-sm border border-stone-200 rounded-lg"
            />
          </div>
          {notice && <p className="text-xs text-[#205d39] font-semibold">{notice}</p>}
          <button
            type="button"
            onClick={async () => {
              const res = await fetch('/api/admin/auth/change-password', {
                method: 'POST',
                credentials: 'include',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${adminSession?.token || ''}`,
                },
                body: JSON.stringify(pwForm),
              });
              const data = await res.json();
              flash(data.message || data.error || 'Solicitação processada.');
            }}
            className="px-4 py-2 bg-[#006a4f] text-white text-xs font-semibold rounded-lg"
          >
            Atualizar Senha Administrativa
          </button>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
          <h2 className="font-editorial text-lg font-bold">Rotina de Backup do Banco de Dados</h2>
          <p className="text-xs text-stone-600">
            Exporte uma cópia estruturada de todas as coleções do portal em formato JSON para guarda segura (não depende do Vercel Blob).
          </p>
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center gap-2 px-4 py-2 bg-stone-900 text-white text-xs font-semibold rounded-lg"
          >
            <Download className="w-4 h-4" />
            Exportar Backup Completo (.JSON)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 32. LOGS DO SISTEMA
  // =========================================================================
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
      <h1 className="font-editorial text-2xl font-bold">Logs & Auditoria do Sistema</h1>
      {state.auditLogs.length === 0 ? (
        <p className="text-xs text-stone-500">Nenhuma ação administrativa registrada nesta sessão ainda.</p>
      ) : (
        <div className="divide-y divide-stone-100">
          {state.auditLogs.map((log) => (
            <div key={log.id} className="py-3 flex flex-wrap justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-stone-900">
                  {log.action} · <span className="text-[#205d39]">{log.module}</span>
                </p>
                <p className="text-stone-500">
                  {log.actorEmail} — {log.details}
                </p>
              </div>
              <span className="text-stone-400 tabular-nums">
                {new Date(log.createdAt).toLocaleString('pt-BR')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
