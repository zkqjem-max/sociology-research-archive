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

  // 초기 샘플 데이터 한 번에 채우기 (관리자 전용)
  const handleSeedSampleData = async () => {
    if (!isAdmin || seeding) return;
    setSeeding(true);
    try {
      if (archives.length === 0) {
        for (const item of INITIAL_ARCHIVES) {
          const { id: _unused, ...rest } = item;
          await addDoc(collection(db, 'archives'), {
            ...rest,
            createdAt: serverTimestamp(),
          });
        }
      }
      if (ideas.length === 0) {
        for (const item of INITIAL_IDEAS) {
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
    <div className="min-h-screen flex flex-col bg-[#faf8f5] text-stone-900">
      {/* 상단 학술지 스타일 마스트헤드 헤더 */}
      <header className="sticky top-0 z-20 bg-[#faf8f5]/95 backdrop-blur border-b-2 border-stone-900/10">
        <div className="h-1.5 bg-gradient-to-r from-rose-950 via-red-900 to-stone-900" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-red-900 mb-1">
              사회학 · 공산주의 · 마르크스 · 정치경제학
            </p>
            <h1 className="font-serif-kr text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
              연구 아카이브 &amp; 콘텐츠 아이디어
            </h1>
          </div>

          {/* 우측 상단: 실제 Google 로그인 / 로그아웃 */}
          <div className="flex items-center gap-3 self-start sm:self-auto">
            {authLoading ? (
              <span className="text-xs text-stone-400">인증 확인 중...</span>
            ) : user ? (
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                    isAdmin
                      ? 'bg-red-950 text-amber-50 border-red-950 shadow-xs'
                      : 'bg-stone-100 text-stone-700 border-stone-300'
                  }`}
                >
                  {isAdmin && <Shield className="w-3.5 h-3.5 text-amber-300" />}
                  <span>{isAdmin ? '관리자' : '방문자'} ({user.email})</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-stone-700 border border-stone-300 hover:bg-stone-100 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>로그아웃</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-stone-900 text-white hover:bg-red-950 transition shadow-xs cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>관리자 로그인 (Google)</span>
              </button>
            )}
          </div>
        </div>

        {/* 내비게이션 탭 */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex gap-8 border-t border-stone-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`inline-flex items-center gap-2 py-3.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'archive'
                ? 'border-red-900 text-red-950'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>연구 아카이브</span>
            <span
              className={`ml-1 px-2 py-0.5 text-xs rounded-full ${
                activeTab === 'archive'
                  ? 'bg-red-900/10 text-red-900'
                  : 'bg-stone-200/80 text-stone-600'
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
                ? 'border-red-900 text-red-950'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            <span>콘텐츠 초고 및 아이디어</span>
            <span
              className={`ml-1 px-2 py-0.5 text-xs rounded-full ${
                activeTab === 'ideas'
                  ? 'bg-red-900/10 text-red-900'
                  : 'bg-stone-200/80 text-stone-600'
              }`}
            >
              {ideas.length}
            </span>
          </button>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* 관리자 안내 및 샘플 데이터 채우기 버튼 */}
        {isAdmin && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              <strong>관리자 계정({ADMIN_EMAIL})</strong>으로 로그인되었습니다. 작성·수정·삭제한 내용은 데이터베이스에 영구 저장됩니다.
            </span>
            {(archives.length === 0 || ideas.length === 0) && (
              <button
                type="button"
                onClick={handleSeedSampleData}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800 transition cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? '샘플 데이터 저장 중...' : '샘플 데이터 한 번에 채우기'}</span>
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
                    className="bg-white p-6 rounded-2xl border border-stone-200 border-l-4 border-l-red-900 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <span className="text-xs font-semibold tracking-wide text-red-900/80">
                          {item.author} · {item.year}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteArchive(item.id)}
                            className="text-stone-400 hover:text-red-600 transition cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <h3 className="font-serif-kr text-lg font-bold text-stone-950 leading-snug mb-3">
                        {item.title}
                      </h3>
                      <p className="text-sm text-stone-600 leading-relaxed mb-4">
                        {item.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex flex-wrap gap-1.5">
                        {(item.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-700 text-xs font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-stone-800 hover:text-stone-950 underline underline-offset-4"
                      >
                        <span>원문/자료 보기</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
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
      </main>

      {/* 푸터 */}
      <footer className="border-t border-stone-200 bg-white/60 py-5 text-center text-xs text-stone-500">
        사회학 · 공산주의 · 마르크스 · 정치경제학 연구 아카이브
      </footer>
    </div>
  );
}
