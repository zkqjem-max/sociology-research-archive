import { useState, useMemo } from 'react';
import {
  BookOpen,
  Lightbulb,
  Search,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  Shield,
  Eye,
  X,
  Check,
  Tag,
} from 'lucide-react';
import { INITIAL_ARCHIVES, INITIAL_IDEAS } from './data/sampleData';

const ALL_TAGS = ['전체', '사회학', '공산주의', '마르크스', '정치경제학'];
const IDEA_STATUSES = ['아이디어 메모', '초고 작성 중', '발표 준비'];

export default function App() {
  const [activeTab, setActiveTab] = useState('archive');
  const [isAdmin, setIsAdmin] = useState(false);

  // 연구 아카이브 상태
  const [archives, setArchives] = useState(INITIAL_ARCHIVES);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('전체');
  const [isArchiveFormOpen, setIsArchiveFormOpen] = useState(false);
  const [archiveForm, setArchiveForm] = useState({
    title: '',
    author: '',
    year: '2026',
    tags: '사회학, 마르크스',
    summary: '',
    link: '',
  });

  // 콘텐츠 초고 및 아이디어 상태
  const [ideas, setIdeas] = useState(INITIAL_IDEAS);
  const [isIdeaFormOpen, setIsIdeaFormOpen] = useState(false);
  const [editingIdeaId, setEditingIdeaId] = useState(null);
  const [ideaForm, setIdeaForm] = useState({
    title: '',
    category: '강의 기획',
    status: '아이디어 메모',
    content: '',
  });

  // 아카이브 필터링
  const filteredArchives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return archives.filter((item) => {
      const matchesTag = selectedTag === '전체' || item.tags.includes(selectedTag);
      if (!matchesTag) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [archives, searchQuery, selectedTag]);

  // 아카이브 추가
  const handleAddArchive = (e) => {
    e.preventDefault();
    if (!archiveForm.title.trim() || !archiveForm.summary.trim()) return;
    const parsedTags = archiveForm.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const newItem = {
      id: `arch-${Date.now()}`,
      title: archiveForm.title.trim(),
      author: archiveForm.author.trim() || '연구실 아카이브',
      year: archiveForm.year.trim() || '2026',
      tags: parsedTags.length > 0 ? parsedTags : ['사회학'],
      summary: archiveForm.summary.trim(),
      link: archiveForm.link.trim() || 'https://scholar.google.com/',
    };
    setArchives([newItem, ...archives]);
    setArchiveForm({
      title: '',
      author: '',
      year: '2026',
      tags: '사회학, 마르크스',
      summary: '',
      link: '',
    });
    setIsArchiveFormOpen(false);
  };

  const handleDeleteArchive = (id) => {
    setArchives(archives.filter((item) => item.id !== id));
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
      title: idea.title,
      category: idea.category,
      status: idea.status,
      content: idea.content,
    });
    setIsIdeaFormOpen(true);
  };

  const handleSaveIdea = (e) => {
    e.preventDefault();
    if (!ideaForm.title.trim() || !ideaForm.content.trim()) return;
    const today = new Date().toISOString().slice(0, 10);

    if (editingIdeaId) {
      setIdeas(
        ideas.map((item) =>
          item.id === editingIdeaId
            ? {
                ...item,
                title: ideaForm.title.trim(),
                category: ideaForm.category.trim() || '연구 메모',
                status: ideaForm.status,
                content: ideaForm.content.trim(),
                updatedAt: today,
              }
            : item
        )
      );
    } else {
      const newIdea = {
        id: `idea-${Date.now()}`,
        title: ideaForm.title.trim(),
        category: ideaForm.category.trim() || '연구 메모',
        status: ideaForm.status,
        content: ideaForm.content.trim(),
        updatedAt: today,
      };
      setIdeas([newIdea, ...ideas]);
    }
    setIsIdeaFormOpen(false);
    setEditingIdeaId(null);
  };

  const handleDeleteIdea = (id) => {
    setIdeas(ideas.filter((item) => item.id !== id));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f4] text-stone-900">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 bg-[#f8f7f4]/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wider uppercase text-stone-500">
              Sociology &amp; Political Economy
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900">
              연구 아카이브 &amp; 콘텐츠 아이디어
            </h1>
          </div>

          {/* 우측 상단: 관리자 모드 토글(임시) */}
          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setIsAdmin(!isAdmin)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all border cursor-pointer ${
                isAdmin
                  ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
              }`}
              title="3교시 Google 로그인 연동 전 권한 분리 UI를 미리 체험합니다"
            >
              {isAdmin ? (
                <>
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>관리자 모드 (임시)</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-stone-500" />
                  <span>방문자 모드 (열람 전용)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 내비게이션 탭 */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex gap-6 border-t border-stone-200/70">
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`inline-flex items-center gap-2 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'archive'
                ? 'border-stone-900 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>연구 아카이브</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-stone-200/80 text-stone-700">
              {archives.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ideas')}
            className={`inline-flex items-center gap-2 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'ideas'
                ? 'border-stone-900 text-stone-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            <span>콘텐츠 초고 및 아이디어</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-stone-200/80 text-stone-700">
              {ideas.length}
            </span>
          </button>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* 관리자 모드 안내 배너 */}
        {isAdmin && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-center justify-between gap-2">
            <span>
              <strong>관리자 모드</strong>가 활성화되었습니다. 자료 및 초고를 추가·수정·삭제할 수 있습니다. (새로고침 시 초기 샘플 데이터로 복원됩니다)
            </span>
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
            {filteredArchives.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-stone-200 text-stone-500 text-sm">
                검색 조건에 맞는 연구 자료가 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredArchives.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <span className="text-xs font-medium text-stone-500">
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
                      <h3 className="text-lg font-bold text-stone-900 leading-snug mb-2.5">
                        {item.title}
                      </h3>
                      <p className="text-sm text-stone-600 leading-relaxed mb-4">
                        {item.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex flex-wrap gap-1.5">
                        {item.tags.map((tag) => (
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
                    : '방문자 모드입니다. 우측 상단에서 관리자 모드로 전환하면 작성·수정·삭제가 가능합니다.'}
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
          </section>
        )}
      </main>

      {/* 푸터 */}
      <footer className="border-t border-stone-200 bg-white/60 py-5 text-center text-xs text-stone-500">
        사회학 · 공산주의 · 마르크스 · 정치경제학 연구 아카이브 (4시간 코딩 입문 수업용 스타터)
      </footer>
    </div>
  );
}
