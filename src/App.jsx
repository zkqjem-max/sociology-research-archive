import { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Lightbulb,
  Search,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  Shield,
  LogIn,
  LogOut,
  X,
  Check,
  Tag,
  Database,
  User,
  GraduationCap,
  PenTool,
  Sparkles,
  KeyRound,
  Download,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, googleProvider, db, ADMIN_EMAIL } from './firebase';
import { INITIAL_ARCHIVES, INITIAL_IDEAS } from './data/sampleData';

const ALL_TAGS = ['전체', '사회학', '공산주의', '마르크스', '정치경제학'];
const IDEA_STATUSES = ['아이디어 메모', '초고 작성 중', '발표 준비'];

export default function App() {
  const [activeTab, setActiveTab] = useState('archive');

  // Firebase 인증 상태
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const isAdmin = Boolean(user && user.email === ADMIN_EMAIL);

  // Firestore 데이터 상태
  const [archives, setArchives] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // 검색 및 필터
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('전체');

  // 아카이브 추가 폼
  const [isArchiveFormOpen, setIsArchiveFormOpen] = useState(false);
  const [archiveForm, setArchiveForm] = useState({
    title: '',
    author: '',
    year: '2026',
    tags: '사회학, 마르크스',
    summary: '',
    link: '',
  });

  // 아이디어 작성/수정 폼
  const [isIdeaFormOpen, setIsIdeaFormOpen] = useState(false);
  const [editingIdeaId, setEditingIdeaId] = useState(null);
  const [ideaForm, setIdeaForm] = useState({
    title: '',
    category: '강의 기획',
    status: '아이디어 메모',
    content: '',
  });

  // Gemini AI 초고/아이디어 생성 상태 (gemini-3.5-flash-lite, 관리자 전용)
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [aiTopic, setAiTopic] = useState('');
  const [aiRefArchiveId, setAiRefArchiveId] = useState('');
  const [aiGenType, setAiGenType] = useState('핵심 아이디어 3가지');
  const [aiResult, setAiResult] = useState('');
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  const [aiTextError, setAiTextError] = useState('');

  const handleSaveApiKeyModal = (e) => {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    setGeminiApiKey(trimmed);
    if (trimmed) {
      localStorage.setItem('gemini_api_key', trimmed);
    } else {
      localStorage.removeItem('gemini_api_key');
    }
    setIsApiKeyModalOpen(false);
  };

  const handleDeleteApiKey = () => {
    setApiKeyInput('');
    setGeminiApiKey('');
    localStorage.removeItem('gemini_api_key');
  };

  const handleGenerateAiIdea = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!geminiApiKey.trim()) {
      setAiTextError('먼저 상단의 "Gemini API 키 설정" 버튼에서 API 키를 입력해 주세요.');
      return;
    }
    if (!aiTopic.trim()) {
      setAiTextError('연구 주제나 키워드를 입력해 주세요.');
      return;
    }

    setIsGeneratingText(true);
    setAiTextError('');
    setAiResult('');

    const refArchive = archives.find((a) => a.id === aiRefArchiveId);
    const refContext = refArchive
      ? `\n\n[참고 연구 자료]\n제목: ${refArchive.title}\n저자: ${refArchive.author}\n요약: ${refArchive.summary}`
      : '';

    const prompt = `당신은 사회학·정치경제학·마르크스주의 연구를 돕는 학술 어시스턴트입니다.
아래 연구 주제와 요청 유형에 맞춰 한국어로 깊이 있고 체계적인 내용을 작성해 주세요.

- 연구 주제/키워드: ${aiTopic.trim()}
- 생성 유형: ${aiGenType}${refContext}`;

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiApiKey.trim()}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          throw new Error('API 키가 올바르지 않거나 권한이 없습니다. Google AI Studio에서 발급받은 키를 다시 확인해 주세요.');
        }
        if (res.status === 429) {
          throw new Error('무료 사용량 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.');
        }
        throw new Error(data?.error?.message || 'AI 생성 요청에 실패했습니다.');
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('AI 응답이 비어 있습니다. 주제를 조금 다르게 입력해 다시 시도해 주세요.');
      }
      setAiResult(text);
    } catch (err) {
      console.error('AI 초고 생성 오류:', err);
      if (err.name === 'TypeError') {
        setAiTextError('네트워크 연결에 문제가 있습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
      } else {
        setAiTextError(err.message || 'AI 생성 중 알 수 없는 오류가 발생했습니다.');
      }
    } finally {
      setIsGeneratingText(false);
    }
  };

  const handleSaveAiResultToIdeas = async () => {
    if (!isAdmin || !aiResult.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    try {
      await addDoc(collection(db, 'ideas'), {
        title: `[AI ${aiGenType}] ${aiTopic.trim()}`,
        category: aiGenType === '강의/칼럼 초고' ? '강의 기획' : '연구 메모',
        status: '초고 작성 중',
        content: aiResult.trim(),
        updatedAt: today,
        createdAt: serverTimestamp(),
      });
      setAiResult('');
      setAiTopic('');
      alert('Firestore에 새 아이디어로 저장되었습니다!');
    } catch (err) {
      console.error('AI 결과 저장 오류:', err);
      alert('저장에 실패했습니다. Firestore 보안 규칙을 확인해 주세요.');
    }
  };

  // Gemini AI 이미지 생성 상태 (사용자 API 키 입력 방식)
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageTargetTitle, setImageTargetTitle] = useState('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState('');

  const handleSaveApiKey = (val) => {
    setGeminiApiKey(val);
    localStorage.setItem('gemini_api_key', val);
  };

  const openImageModal = (item) => {
    setImageTargetTitle(item.title);
    setImagePrompt(
      `학술 에디토리얼 일러스트레이션 스타일: "${item.title}" 주제를 상징하는 세련되고 깊이 있는 미니멀 아트워크. 핵심 내용: ${item.summary.slice(0, 120)}`
    );
    setGeneratedImageUrl('');
    setImageError('');
    setIsImageModalOpen(true);
  };

  const handleGenerateImage = async (e) => {
    e.preventDefault();
    if (!geminiApiKey.trim()) {
      setImageError('먼저 Gemini API 키를 입력해 주세요.');
      return;
    }
    if (!imagePrompt.trim()) return;

    setIsGeneratingImage(true);
    setImageError('');
    setGeneratedImageUrl('');

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent?key=${geminiApiKey.trim()}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: imagePrompt.trim() }] }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
            },
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || '이미지 생성 요청에 실패했습니다.');
      }

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((p) => p.inlineData?.data);
      if (!imagePart) {
        throw new Error('응답에 이미지가 포함되지 않았습니다. 프롬프트를 조금 바꿔 다시 시도해 주세요.');
      }

      const mimeType = imagePart.inlineData.mimeType || 'image/png';
      setGeneratedImageUrl(`data:${mimeType};base64,${imagePart.inlineData.data}`);
    } catch (err) {
      console.error('이미지 생성 오류:', err);
      setImageError(err.message || '이미지 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // 로그인 상태 구독
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Firestore 실시간 구독 (archives, ideas)
  useEffect(() => {
    const archivesQuery = query(collection(db, 'archives'), orderBy('createdAt', 'desc'));
    const ideasQuery = query(collection(db, 'ideas'), orderBy('createdAt', 'desc'));

    const unsubArchives = onSnapshot(
      archivesQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setArchives(list);
        setDataLoading(false);
      },
      (err) => {
        console.error('아카이브 불러오기 오류:', err);
        setDataLoading(false);
      }
    );

    const unsubIdeas = onSnapshot(
      ideasQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setIdeas(list);
      },
      (err) => {
        console.error('아이디어 불러오기 오류:', err);
      }
    );

    return () => {
      unsubArchives();
      unsubIdeas();
    };
  }, []);

  // Google 로그인 / 로그아웃
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('로그인 오류:', err);
      alert('구글 로그인에 실패했습니다. Firebase 콘솔의 승인된 도메인 설정을 확인해 주세요.');
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsArchiveFormOpen(false);
      setIsIdeaFormOpen(false);
    } catch (err) {
      console.error('로그아웃 오류:', err);
    }
  };

  // 초기 샘플 데이터 한 번에 채우기 (관리자 전용, 중복 방지)
  const handleSeedSampleData = async () => {
    if (!isAdmin || seeding) return;
    setSeeding(true);
    try {
      const existingArchiveTitles = new Set(archives.map((a) => a.title));
      for (const item of INITIAL_ARCHIVES) {
        if (!existingArchiveTitles.has(item.title)) {
          const { id: _unused, ...rest } = item;
          await addDoc(collection(db, 'archives'), {
            ...rest,
            createdAt: serverTimestamp(),
          });
        }
      }

      const existingIdeaTitles = new Set(ideas.map((i) => i.title));
      for (const item of INITIAL_IDEAS) {
        if (!existingIdeaTitles.has(item.title)) {
          const { id: _unused, ...rest } = item;
          await addDoc(collection(db, 'ideas'), {
            ...rest,
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      console.error('샘플 데이터 저장 오류:', err);
      alert('샘플 데이터 저장 중 오류가 발생했습니다. Firestore 보안 규칙을 확인해 주세요.');
    } finally {
      setSeeding(false);
    }
  };

  // 아카이브 필터링
  const filteredArchives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return archives.filter((item) => {
      const tags = item.tags || [];
      const matchesTag = selectedTag === '전체' || tags.includes(selectedTag);
      if (!matchesTag) return false;
      if (!q) return true;
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        (item.author || '').toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [archives, searchQuery, selectedTag]);

  // 아카이브 추가
  const handleAddArchive = async (e) => {
    e.preventDefault();
    if (!isAdmin || !archiveForm.title.trim() || !archiveForm.summary.trim()) return;
    const parsedTags = archiveForm.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await addDoc(collection(db, 'archives'), {
        title: archiveForm.title.trim(),
        author: archiveForm.author.trim() || '연구실 아카이브',
        year: archiveForm.year.trim() || '2026',
        tags: parsedTags.length > 0 ? parsedTags : ['사회학'],
        summary: archiveForm.summary.trim(),
        link: archiveForm.link.trim() || 'https://scholar.google.com/',
        createdAt: serverTimestamp(),
      });
      setArchiveForm({
        title: '',
        author: '',
        year: '2026',
        tags: '사회학, 마르크스',
        summary: '',
        link: '',
      });
      setIsArchiveFormOpen(false);
    } catch (err) {
      console.error('아카이브 추가 오류:', err);
      alert('자료를 저장하지 못했습니다.');
    }
  };

  const handleDeleteArchive = async (id) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'archives', id));
    } catch (err) {
      console.error('아카이브 삭제 오류:', err);
      alert('자료를 삭제하지 못했습니다.');
    }
  };

  // 아이디어 작성/수정 폼 열기
  const openCreateIdea = () => {
    setEditingIdeaId(null);
    setIdeaForm({
      title: '',
      category: '강의 기획',
      status: '아이디어 메모',
      content: '',
    });
    setIsIdeaFormOpen(true);
  };

  const openEditIdea = (idea) => {
    setEditingIdeaId(idea.id);
    setIdeaForm({
      title: idea.title || '',
      category: idea.category || '강의 기획',
      status: idea.status || '아이디어 메모',
      content: idea.content || '',
    });
    setIsIdeaFormOpen(true);
  };

  const handleSaveIdea = async (e) => {
    e.preventDefault();
    if (!isAdmin || !ideaForm.title.trim() || !ideaForm.content.trim()) return;
    const today = new Date().toISOString().slice(0, 10);

    try {
      if (editingIdeaId) {
        await updateDoc(doc(db, 'ideas', editingIdeaId), {
          title: ideaForm.title.trim(),
          category: ideaForm.category.trim() || '연구 메모',
          status: ideaForm.status,
          content: ideaForm.content.trim(),
          updatedAt: today,
        });
      } else {
        await addDoc(collection(db, 'ideas'), {
          title: ideaForm.title.trim(),
          category: ideaForm.category.trim() || '연구 메모',
          status: ideaForm.status,
          content: ideaForm.content.trim(),
          updatedAt: today,
          createdAt: serverTimestamp(),
        });
      }
      setIsIdeaFormOpen(false);
      setEditingIdeaId(null);
    } catch (err) {
      console.error('아이디어 저장 오류:', err);
      alert('아이디어를 저장하지 못했습니다.');
    }
  };

  const handleDeleteIdea = async (id) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'ideas', id));
    } catch (err) {
      console.error('아이디어 삭제 오류:', err);
      alert('아이디어를 삭제하지 못했습니다.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* 상단 네비게이션 바 */}
      <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-amber-500/20">
              社
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-widest text-amber-400">
                사회학 · 공산주의 · 마르크스 · 정치경제학
              </p>
              <h1 className="font-serif-kr text-xl sm:text-2xl font-bold tracking-tight text-white">
                연구 아카이브 &amp; 콘텐츠 아이디어
              </h1>
            </div>
          </div>

          {/* 우측 상단: 관리자 API 키 설정 + Google 로그인 / 로그아웃 */}
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setApiKeyInput(geminiApiKey);
                  setIsApiKeyModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  geminiApiKey
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70 hover:bg-emerald-900/80'
                    : 'bg-slate-900 text-amber-300 border-amber-500/50 hover:bg-slate-800'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{geminiApiKey ? 'Gemini API 키 (저장됨)' : 'Gemini API 키 설정'}</span>
              </button>
            )}
            {authLoading ? (
              <span className="text-xs text-slate-400">인증 확인 중...</span>
            ) : user ? (
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                    isAdmin
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                      : 'bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  {isAdmin && <Shield className="w-3.5 h-3.5 text-slate-950" />}
                  <span>{isAdmin ? '관리자' : '방문자'} ({user.email})</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-700 hover:bg-slate-800 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>로그아웃</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition shadow-md shadow-amber-500/20 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>관리자 로그인 (Google)</span>
              </button>
            )}
          </div>
        </div>

        {/* 내비게이션 탭 */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex gap-8 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`inline-flex items-center gap-2 py-3.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'archive'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>연구 아카이브</span>
            <span
              className={`ml-1 px-2 py-0.5 text-xs rounded-full ${
                activeTab === 'archive'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {archives.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ideas')}
            className={`inline-flex items-center gap-2 py-3.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'ideas'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            <span>콘텐츠 초고 및 아이디어</span>
            <span
              className={`ml-1 px-2 py-0.5 text-xs rounded-full ${
                activeTab === 'ideas'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {ideas.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-2 py-3.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4" />
            <span>연구자 프로필</span>
          </button>
        </div>
      </header>

      {/* 히어로 배너 */}
      <div className="bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-3">
              실시간 클라우드 연구 노트
            </span>
            <h2 className="font-serif-kr text-2xl sm:text-3xl font-bold text-white leading-snug">
              비판적 사회학과 정치경제학의 기록
            </h2>
            <p className="text-sm text-slate-400 mt-1.5">
              고전 텍스트 해제부터 현대 자본주의 분석, 강의·칼럼 아이디어까지 한곳에 모아둡니다.
            </p>
          </div>
          <div className="flex gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-center min-w-[96px]">
              <p className="text-xs text-slate-400">연구 자료</p>
              <p className="text-2xl font-bold text-amber-400 mt-0.5">{archives.length}</p>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-center min-w-[96px]">
              <p className="text-xs text-slate-400">아이디어</p>
              <p className="text-2xl font-bold text-rose-400 mt-0.5">{ideas.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* 관리자 안내 및 샘플 데이터 채우기 버튼 */}
        {isAdmin && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              <strong>관리자 계정({ADMIN_EMAIL})</strong>으로 로그인되었습니다. 작성·수정·삭제한 내용은 데이터베이스에 영구 저장됩니다.
            </span>
            {(archives.length < INITIAL_ARCHIVES.length || ideas.length < INITIAL_IDEAS.length) && (
              <button
                type="button"
                onClick={handleSeedSampleData}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800 transition cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? '샘플 데이터 저장 중...' : '샘플 데이터 채우기 (15+8건)'}</span>
              </button>
            )}
          </div>
        )}

        {/* 일반 구글 계정 로그인 시 안내 */}
        {user && !isAdmin && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-stone-100 border border-stone-200 text-stone-700 text-xs sm:text-sm">
            일반 방문자 계정으로 로그인되었습니다. 자료 열람만 가능하며, 작성·수정·삭제는 지정된 관리자 계정만 이용할 수 있습니다.
          </div>
        )}

        {/* 탭 1: 연구 아카이브 */}
        {activeTab === 'archive' && (
          <section className="space-y-6">
            {/* 검색 및 태그 필터 바 */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="제목, 저자, 요약, 태그로 연구 자료 검색..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400 focus:bg-white transition"
                  />
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsArchiveFormOpen(!isArchiveFormOpen)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-medium hover:bg-stone-800 transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>새 연구 자료 추가</span>
                  </button>
                )}
              </div>

              {/* 태그 필터 */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 mr-1">
                  <Tag className="w-3.5 h-3.5" />
                  주제 필터:
                </span>
                {ALL_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                      selectedTag === tag
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>

            {/* 관리자 전용: 새 연구 자료 추가 폼 */}
            {isAdmin && isArchiveFormOpen && (
              <form
                onSubmit={handleAddArchive}
                className="bg-white p-5 rounded-2xl border border-stone-300 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900">새 연구 자료 등록</h2>
                  <button
                    type="button"
                    onClick={() => setIsArchiveFormOpen(false)}
                    className="text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="자료 제목 *"
                    value={archiveForm.title}
                    onChange={(e) => setArchiveForm({ ...archiveForm, title: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                  <input
                    type="text"
                    placeholder="저자 / 출처 (예: 카를 마르크스)"
                    value={archiveForm.author}
                    onChange={(e) => setArchiveForm({ ...archiveForm, author: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                  <input
                    type="text"
                    placeholder="태그 (쉼표로 구분: 사회학, 마르크스)"
                    value={archiveForm.tags}
                    onChange={(e) => setArchiveForm({ ...archiveForm, tags: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                  <input
                    type="url"
                    placeholder="외부 논문/파일 링크 (https://...)"
                    value={archiveForm.link}
                    onChange={(e) => setArchiveForm({ ...archiveForm, link: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="핵심 요약 및 해제 *"
                  value={archiveForm.summary}
                  onChange={(e) => setArchiveForm({ ...archiveForm, summary: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsArchiveFormOpen(false)}
                    className="px-4 py-2 text-sm text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-stone-900 text-white rounded-xl hover:bg-stone-800 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    등록하기
                  </button>
                </div>
              </form>
            )}

            {/* 아카이브 카드 목록 */}
            {dataLoading ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-stone-200 text-stone-500 text-sm">
                데이터베이스에서 연구 자료를 불러오는 중입니다...
              </div>
            ) : filteredArchives.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-stone-200 text-stone-500 text-sm">
                {archives.length === 0
                  ? '아직 등록된 연구 자료가 없습니다. 관리자로 로그인해 자료를 추가하거나 샘플 데이터를 채워보세요.'
                  : '검색 조건에 맞는 연구 자료가 없습니다.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredArchives.map((item) => (
                  <article
                    key={item.id}
                    className="bg-slate-900/90 p-6 rounded-2xl border border-slate-800 hover:border-amber-500/60 shadow-lg transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <span className="text-xs font-semibold tracking-wide text-amber-400">
                          {item.author} · {item.year}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteArchive(item.id)}
                            className="text-slate-500 hover:text-rose-400 transition cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <h3 className="font-serif-kr text-lg font-bold text-white leading-snug mb-3">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed mb-4">
                        {item.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex flex-wrap gap-1.5">
                        {(item.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-md bg-slate-800 text-amber-300 text-xs font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openImageModal(item)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:text-rose-300 transition cursor-pointer"
                          title="이 자료를 바탕으로 AI 이미지 생성"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>AI 이미지</span>
                        </button>
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 underline underline-offset-4"
                        >
                          <span>원문/자료 보기</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 탭 2: 콘텐츠 초고 및 아이디어 */}
        {activeTab === 'ideas' && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-xs">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  강의안 · 칼럼 · 학회 발표 아이디어 노트
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {isAdmin
                    ? '관리자 모드입니다. 새로운 초고를 작성하거나 기존 메모를 수정·삭제할 수 있습니다.'
                    : '방문자 모드입니다. 우측 상단에서 관리자 구글 계정으로 로그인하면 작성·수정·삭제가 가능합니다.'}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateIdea}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-medium hover:bg-stone-800 transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>새 아이디어 작성</span>
                </button>
              )}
            </div>

            {/* 관리자 전용: 아이디어 작성/수정 폼 */}
            {isAdmin && isIdeaFormOpen && (
              <form
                onSubmit={handleSaveIdea}
                className="bg-white p-5 rounded-2xl border border-stone-300 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-stone-900">
                    {editingIdeaId ? '아이디어 / 초고 수정' : '새 아이디어 / 초고 작성'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsIdeaFormOpen(false)}
                    className="text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <input
                  type="text"
                  required
                  placeholder="제목 *"
                  value={ideaForm.title}
                  onChange={(e) => setIdeaForm({ ...ideaForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    placeholder="분류 (예: 강의 기획, 에세이 / 칼럼)"
                    value={ideaForm.category}
                    onChange={(e) => setIdeaForm({ ...ideaForm, category: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                  <select
                    value={ideaForm.status}
                    onChange={(e) => setIdeaForm({ ...ideaForm, status: e.target.value })}
                    className="px-3.5 py-2 text-sm border border-stone-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                  >
                    {IDEA_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  required
                  rows={4}
                  placeholder="아이디어 및 초고 내용을 자유롭게 작성하세요 *"
                  value={ideaForm.content}
                  onChange={(e) => setIdeaForm({ ...ideaForm, content: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-stone-400"
                />

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsIdeaFormOpen(false)}
                    className="px-4 py-2 text-sm text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-stone-900 text-white rounded-xl hover:bg-stone-800 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {editingIdeaId ? '수정 완료' : '저장하기'}
                  </button>
                </div>
              </form>
            )}

            {/* 관리자 전용: AI 초고/아이디어 생성 패널 (gemini-3.5-flash-lite) */}
            {isAdmin && (
              <div className="bg-slate-900/90 p-5 sm:p-6 rounded-2xl border border-amber-500/30 shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>AI 초고 · 아이디어 생성 (gemini-3.5-flash-lite)</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      연구 주제를 입력하면 AI가 초고나 아이디어를 작성해 드립니다.
                    </p>
                  </div>
                  {!geminiApiKey && (
                    <button
                      type="button"
                      onClick={() => setIsApiKeyModalOpen(true)}
                      className="text-xs font-semibold text-amber-300 underline underline-offset-4 cursor-pointer self-start sm:self-auto"
                    >
                      먼저 API 키 설정하기
                    </button>
                  )}
                </div>

                <form onSubmit={handleGenerateAiIdea} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder="연구 주제/키워드 (예: 마르크스의 가치론과 플랫폼 노동)"
                      className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-slate-950 text-white border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <select
                      value={aiGenType}
                      onChange={(e) => setAiGenType(e.target.value)}
                      className="px-3.5 py-2.5 text-sm bg-slate-950 text-white border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="핵심 아이디어 3가지">핵심 아이디어 3가지</option>
                      <option value="강의/칼럼 초고">강의/칼럼 초고</option>
                      <option value="연구 메모 요약">연구 메모 요약</option>
                    </select>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <select
                      value={aiRefArchiveId}
                      onChange={(e) => setAiRefArchiveId(e.target.value)}
                      className="flex-1 px-3.5 py-2 text-xs bg-slate-950 text-slate-300 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">(선택) 참고할 기존 연구 자료 선택 안 함</option>
                      {archives.map((a) => (
                        <option key={a.id} value={a.id}>
                          참고 자료: {a.title}
                        </option>
                      ))}
                    </select>

                    <button
                      type="submit"
                      disabled={isGeneratingText}
                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400 transition cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{isGeneratingText ? 'AI 생성 중...' : 'AI로 생성하기'}</span>
                    </button>
                  </div>
                </form>

                {aiTextError && (
                  <p className="text-xs text-rose-400 bg-rose-950/50 border border-rose-800/60 px-3.5 py-2.5 rounded-xl">
                    {aiTextError}
                  </p>
                )}

                {aiResult && (
                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm text-slate-200 whitespace-pre-line leading-relaxed max-h-80 overflow-y-auto">
                      {aiResult}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAiResult('')}
                        className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                      >
                        결과 지우기
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAiResultToIdeas}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-500 text-slate-950 rounded-xl hover:bg-emerald-400 transition cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>아이디어로 저장</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 아이디어 목록 */}
            {ideas.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-stone-200 text-stone-500 text-sm">
                아직 등록된 초고나 아이디어가 없습니다.
              </div>
            ) : (
              <div className="space-y-4">
                {ideas.map((idea) => (
                  <article
                    key={idea.id}
                    className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-700 text-xs font-medium">
                          {idea.category}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                            idea.status === '발표 준비'
                              ? 'bg-emerald-50 text-emerald-700'
                              : idea.status === '초고 작성 중'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-sky-50 text-sky-700'
                          }`}
                        >
                          {idea.status}
                        </span>
                        <span className="text-xs text-stone-400">수정일: {idea.updatedAt}</span>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditIdea(idea)}
                            className="p-1.5 text-stone-400 hover:text-stone-800 rounded-lg hover:bg-stone-100 transition cursor-pointer"
                            title="수정"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIdea(idea.id)}
                            className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <h3 className="text-lg font-bold text-stone-900 mb-2">{idea.title}</h3>
                    <p className="text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                      {idea.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        {/* 탭 3: 연구자 프로필 */}
        {activeTab === 'profile' && (
          <section className="space-y-6">
            <div className="bg-slate-900/90 p-6 sm:p-8 rounded-2xl border border-slate-800 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-800">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 font-serif-kr font-bold text-2xl shrink-0">
                  임
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h2 className="font-serif-kr text-2xl font-bold text-white">임정빈</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                      필명: 차새
                    </span>
                  </div>
                  <p className="text-sm text-slate-300">
                    경상국립대학교 사회학과 박사 · 사회학 연구자 · 웹소설 작가 · 비판적 인구학 연재 작가
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
                <div className="space-y-3">
                  <h3 className="inline-flex items-center gap-2 text-sm font-bold text-amber-400">
                    <GraduationCap className="w-4 h-4" />
                    <span>학술 연구 및 소속</span>
                  </h3>
                  <ul className="text-sm text-slate-300 space-y-2 leading-relaxed list-disc list-inside">
                    <li>경상국립대학교 사회학과 박사 (사회학과 강사 및 사회적치유연구센터 연구원 활동)</li>
                    <li>주요 연구: 마르크스 인구학, 상대적 과잉인구론, 저출생·지방소멸 정책 비판</li>
                    <li>대학 공교육의 사교육화·지대추구 문제, 이행기 정의 및 5·18 관련 공동 연구</li>
                  </ul>
                </div>

                <div className="space-y-3">
                  <h3 className="inline-flex items-center gap-2 text-sm font-bold text-rose-400">
                    <PenTool className="w-4 h-4" />
                    <span>집필 및 콘텐츠 활동</span>
                  </h3>
                  <ul className="text-sm text-slate-300 space-y-2 leading-relaxed list-disc list-inside">
                    <li>
                      <strong>밀리로드 《상식에 의문을 던지는 비판적 인구학》</strong> 연재 작가 — 대학 ‘인구와 가족’ 강의를 바탕으로 저출산·고령화 담론 이면의 권력과 자본의 논리를 분석
                    </li>
                    <li>
                      <strong>현대 판타지 웹소설 《사기의 신》</strong> 작가 (필명 ‘차새’, 총 5권 완결)
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-800 flex flex-wrap gap-3">
                <a
                  href="https://www.millie.co.kr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition"
                >
                  <span>밀리로드 《비판적 인구학》</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href="https://www.google.com/search?q=%EC%B0%A8%EC%83%88+%EC%82%AC%EA%B8%B0%EC%9D%98+%EC%8B%A0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  <span>웹소설 《사기의 신》 검색</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href="https://www.dbpia.co.kr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition"
                >
                  <span>DBpia 학술 논문 검색</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* 관리자 전용: Gemini API 키 설정 모달 */}
      {isAdmin && isApiKeyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveApiKeyModal}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>Gemini API 키 설정 (관리자 전용)</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsApiKeyModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-400 underline underline-offset-2"
              >
                Google AI Studio
              </a>
              에서 무료로 발급받을 수 있습니다. 입력한 키는 현재 브라우저(localStorage)에만 저장되며 서버나 GitHub에는 절대 저장되지 않습니다.
            </p>

            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy... 형태의 Gemini API 키 입력"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-950 text-white border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <div className="flex items-center justify-between pt-2">
              {geminiApiKey ? (
                <button
                  type="button"
                  onClick={handleDeleteApiKey}
                  className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  저장된 키 삭제
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsApiKeyModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-amber-500 text-slate-950 rounded-xl hover:bg-amber-400 cursor-pointer"
                >
                  저장하기
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* AI 이미지 생성 모달 */}
      {isImageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gemini AI 이미지 생성 (gemini-3.1-flash-lite-image)</span>
                </p>
                <h3 className="font-serif-kr text-lg font-bold text-white mt-1">
                  {imageTargetTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsImageModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 사용자 Gemini API 키 입력 */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>내 Gemini API 키 (브라우저에만 저장됨)</span>
              </label>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => handleSaveApiKey(e.target.value)}
                placeholder="AIzaSy... 형태의 Gemini API 키를 입력하세요"
                className="w-full px-3.5 py-2 text-sm bg-slate-950 text-white border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <form onSubmit={handleGenerateImage} className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  이미지 생성 프롬프트 (자유롭게 수정 가능)
                </label>
                <textarea
                  rows={3}
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-slate-950 text-white border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {imageError && (
                <p className="text-xs text-rose-400 bg-rose-950/50 border border-rose-800/60 px-3 py-2 rounded-lg">
                  {imageError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsImageModalOpen(false)}
                  className="px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  닫기
                </button>
                <button
                  type="submit"
                  disabled={isGeneratingImage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-amber-500 text-slate-950 rounded-xl hover:bg-amber-400 transition cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isGeneratingImage ? '이미지 생성 중...' : '이미지 생성하기'}</span>
                </button>
              </div>
            </form>

            {generatedImageUrl && (
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <img
                  src={generatedImageUrl}
                  alt={imageTargetTitle}
                  className="w-full rounded-xl border border-slate-700 shadow-md"
                />
                <div className="flex justify-end">
                  <a
                    href={generatedImageUrl}
                    download={`research-image-${Date.now()}.png`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-slate-800 text-amber-300 border border-slate-700 rounded-xl hover:bg-slate-700 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>이미지 다운로드</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 푸터 */}
      <footer className="border-t border-stone-200 bg-white/60 py-5 text-center text-xs text-stone-500">
        사회학 · 공산주의 · 마르크스 · 정치경제학 연구 아카이브
      </footer>
    </div>
  );
}
