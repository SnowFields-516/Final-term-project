import { useState, useEffect } from 'react';

export default function Library({ currentUser }) {
  /**
   * @description 시스템 초기 로딩 및 도서 마스터 정보 데이터 정의
   * 각 도서 인스턴스는 고유 ID, 제목, 저자, 총 수량, 잔여 수량, 누적 대출 횟수, 대출자 목록을 가집니다.
   */
  const [books, setBooks] = useState([
    { id: 1, title: '자바스크립트 완벽 가이드', author: '데이비드 플래너건', total: 3, currentCount: 3, rentCount: 15, rentedUsers: [] },
    { id: 2, title: '리액트 프로그래밍 마스터', author: '아키타 카즈야', total: 2, currentCount: 1, rentCount: 42, rentedUsers: [] },
    { id: 3, title: '파이썬으로 배우는 자료구조', author: '천인국', total: 1, currentCount: 0, rentCount: 8, rentedUsers: [] },
    { id: 4, title: '컴퓨터 보안 기초', author: '양대일', total: 5, currentCount: 5, rentCount: 29, rentedUsers: [] },
    { id: 5, title: 'C++ 하이킹 알고리즘 투어', author: '윤성우', total: 3, currentCount: 2, rentCount: 21, rentedUsers: [] },
    { id: 6, title: '쉽게 읽는 대한민국 민법개론', author: '홍학수', total: 2, currentCount: 2, rentCount: 14, rentedUsers: [] },
    { id: 7, title: '웹 프론트엔드 성능 최적화 가이드', author: '유동균', total: 4, currentCount: 4, rentCount: 35, rentedUsers: [] },
    { id: 8, title: '데이터베이스 시스템과 SQL 마스터리', author: '이석호', total: 3, currentCount: 1, rentCount: 50, rentedUsers: [] },
    { id: 9, title: '사이버 해킹 취약점 분석 실무 (DVWA)', author: '박재범', total: 2, currentCount: 2, rentCount: 19, rentedUsers: [] },
    { id: 10, title: '디스크리트 매스매틱스 : 이산수학의 이해', author: '김대수', total: 5, currentCount: 5, rentCount: 11, rentedUsers: [] },
  ]);

  /**
   * @description 사용자 인터랙션 제어를 위한 폼 제어 및 검색 입력 렉시컬 상태 관리
   */
  const [searchTerm, setSearchTerm] = useState('');
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('');

  /**
   * @description 브라우저 영속성 스토리지(localStorage) 연동 및 통합 가상 데이터베이스 엔티티 초기화
   * 새로고침이나 세션 종료 시에도 데이터가 파괴되지 않도록 JSON 디코딩을 통해 상태 파싱을 수행합니다.
   */
  const [db, setDb] = useState(() => {
    const saved = localStorage.getItem('SMART_ROOM_DATABASE');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          reservations: parsed.reservations || [],
          bookLogs: parsed.bookLogs || [],
          rentedBooksState: parsed.rentedBooksState || null
        };
      } catch (e) {
        console.error("데이터베이스 초기화 파싱 실패: ", e);
      }
    }
    return { reservations: [], bookLogs: [], rentedBooksState: null };
  });

  /**
   * @description 세션 연동 유저 정보 추출 (비회원 데모 상황 대비용 폴백 아카이브 지정)
   */
  const activeUserId = currentUser?.id || '202514032';
  const activeUserName = currentUser?.name || '서민우';

  /**
   * @description 의존성 라이프사이클 훅: 스토리지 내 저장된 영속성 도서 레코드 인스턴스가 존재할 경우 동적 동기화 실행
   */
  useEffect(() => {
    if (db.rentedBooksState) {
      setBooks(db.rentedBooksState);
    }
  }, []);

  /**
   * @description 지정 저장소 영속성 데이터 커밋 트랜잭션 함수
   * 다른 도서 모듈 및 예약 모듈의 기존 데이터 무결성을 파괴하지 않기 위해 얕은 복사본을 생성하여 병합 쓰기를 수행합니다.
   */
  const saveToLocalStorage = (updatedLogs, updatedBooks) => {
    const saved = localStorage.getItem('SMART_ROOM_DATABASE');
    const existing = saved ? JSON.parse(saved) : {};
    
    const newDbStructure = {
      ...existing,
      bookLogs: updatedLogs,
      rentedBooksState: updatedBooks
    };

    setDb({
      reservations: existing.reservations || [],
      bookLogs: updatedLogs,
      rentedBooksState: updatedBooks
    });

    localStorage.setItem('SMART_ROOM_DATABASE', JSON.stringify(newDbStructure));
  };

  /**
   * @description 도서 대여 비즈니스 로직 연산부
   * 동일 사용자의 동일 도서 중복 대여 방지 검증, 잔여 재고 유효성 분석 후 원자적 트랜잭션 처리 및 실시간 로그를 생성합니다.
   */
  const handleRentBook = (id) => {
    if (!currentUser) return;

    let alertTriggered = false;
    const updatedBooks = books.map(book => {
      if (book.id === id) {
        // 중복 대여 차단 예외 처리 (가드 로직)
        if (book.rentedUsers.includes(activeUserId)) {
          alert(`⚠️ 이미 대여 중인 도서입니다. 한 권만 대여할 수 있습니다.`);
          alertTriggered = true;
          return book;
        }
        // 잔여 수량 유효성 검증 후 상태 업데이트 연산
        if (book.currentCount > 0) {
          const timestamp = new Date().toLocaleString('ko-KR');
          const newLog = {
            userId: activeUserId,
            userName: activeUserName,
            bookTitle: book.title,
            action: '대출',
            timestamp: timestamp
          };
          
          alert(`📚 [${book.title}] 대여가 완료되었습니다.`);
          alertTriggered = true;

          const modifiedBook = { 
            ...book, 
            currentCount: book.currentCount - 1, 
            rentCount: book.rentCount + 1,
            rentedUsers: [...book.rentedUsers, activeUserId] 
          };

          // 비동기 스케줄링을 통해 컴포넌트 렌더링 주기를 방해하지 않고 스토리지 DB에 동기화 반영
          setTimeout(() => {
            const nextLogs = [...(db.bookLogs || []), newLog];
            const nextBooks = books.map(b => b.id === id ? modifiedBook : b);
            saveToLocalStorage(nextLogs, nextBooks);
          }, 0);

          return modifiedBook;
        }
      }
      return book;
    });

    if (alertTriggered) {
      setBooks(updatedBooks);
    }
  };

  /**
   * @description 도서 반납 비즈니스 로직 연산부
   * 사용자 식별 정보와 대출자 명부를 실시간 비교 대조하여 일치할 경우 원장을 복구하고 스토리지에 데이터를 커밋합니다.
   */
  const handleReturnBook = (id) => {
    if (!currentUser) return;

    let alertTriggered = false;
    const updatedBooks = books.map(book => {
      if (book.id === id && book.rentedUsers.includes(activeUserId)) {
        const timestamp = new Date().toLocaleString('ko-KR');
        const newLog = {
          userId: activeUserId,
          userName: activeUserName,
          bookTitle: book.title,
          action: '반납',
          timestamp: timestamp
        };

        alert(`📦 [${book.title}] 반납이 완료되었습니다.`);
        alertTriggered = true;

        const modifiedBook = {
          ...book,
          currentCount: book.currentCount + 1, 
          rentedUsers: book.rentedUsers.filter(uid => uid !== activeUserId) 
        };

        setTimeout(() => {
          const nextLogs = [...(db.bookLogs || []), newLog];
          const nextBooks = books.map(b => b.id === id ? modifiedBook : b);
          saveToLocalStorage(nextLogs, nextBooks);
        }, 0);

        return modifiedBook;
      }
      return book;
    });

    if (alertTriggered) {
      setBooks(updatedBooks);
    }
  };

  /**
   * @description 실시간 가변 검색 필터 알고리즘 (도서 제목 및 저자 필드 다중 매칭 연산)
   */
  const filteredBooks = books.filter(book =>
    book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    book.author.toLowerCase().includes(searchTerm.toLowerCase())
  );

  /**
   * @description 데이터 통계 연산부: 대출 빈도(rentCount)를 기준으로 내림차순 정렬 후 상위 TOP 3 슬라이싱 알고리즘 수행
   */
  const popularBooks = [...books]
    .sort((a, b) => b.rentCount - a.rentCount)
    .slice(0, 3);

  /**
   * @description 권한 관리자(admin) 전용 신규 자산 인스턴스 신규 편입 처리 함수
   */
  const handleAddBook = (e) => {
    e.preventDefault();
    if (!newBookTitle.trim()) return;
    const newBook = {
      id: Date.now(),
      title: newBookTitle,
      author: newBookAuthor.trim() || '미상',
      total: 3,
      currentCount: 3,
      rentCount: 0,
      rentedUsers: [] 
    };
    
    const nextBooks = [...books, newBook];
    setBooks(nextBooks);
    saveToLocalStorage(db.bookLogs, nextBooks);
    setNewBookTitle('');
    setNewBookAuthor('');
  };

  /**
   * @description 권한 관리자(admin) 전용 도서 자산 영구 삭제 및 동기화 처리 함수
   */
  const handleDeleteBook = (id) => {
    const nextBooks = books.filter(book => book.id !== id);
    setBooks(nextBooks);
    saveToLocalStorage(db.bookLogs, nextBooks);
  };

  return (
    <div style={{ padding: '20px', fontFamily: '"Pretendard", sans-serif', backgroundColor: '#f1f5f9', minHeight: '100vh' }}>
      
      {/* 종합 인포메이션 대시보드 헤더 */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
        <div>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0, color: '#1e293b' }}>📚 AI 융합학부 학과 전용 도서 종합 대여반</h2>
          <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0' }}>안전한 LocalStorage 지정 스토리지 구조 데이터 인스턴스 맵 세팅 완료</p>
        </div>
        <div style={{ backgroundColor: '#e0f2fe', padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 'bold', color: '#0369a1', border: '1px solid #bae6fd' }}>
          👤 대여자 정보: <span>{activeUserName} [{activeUserId}]</span>
        </div>
      </div>

      {/* 통계 기반 실시간 실시간 랭킹 디스플레이 보드 */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '15px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
        <h4 style={{ margin: '0 0 10px 0', fontSize: '13px', fontWeight: 'bold', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          🏆 실시간 인기 도서 TOP 3 (대여 시 실시간 순위 자동 리포지셔닝)
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px' }}>
          {popularBooks.map((book, index) => {
            const medalColors = ['#f59e0b', '#94a3b8', '#b45309'];
            return (
              <div key={book.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 15px', backgroundColor: '#f8fafc', borderRadius: '8px', borderLeft: `4px solid ${medalColors[index] || '#cbd5e1'}` }}>
                <span style={{ fontSize: '16px', fontWeight: 'black', color: medalColors[index] }}>{index + 1}위</span>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>{book.author} · <strong style={{ color: '#2563eb' }}>{book.rentCount}회</strong> 대여</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 동적 검색 통제 컨테이너 */}
      <div style={{ marginBottom: '20px' }}>
        <input 
          type="text" 
          placeholder="🔍 찾으시는 책의 제목 또는 저자명을 입력하시면 실시간 가변 필터가 적용됩니다..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ width: '100%', padding: '12px 16px', fontSize: '14px', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.02)', boxSizing: 'border-box', outline: 'none' }}
        />
      </div>

      {/* 관리자 오퍼레이션 콘솔 뷰 패널 */}
      {currentUser?.role === 'admin' && (
        <div style={{ padding: '15px', backgroundColor: '#fffbe6', border: '1px solid #ffe58f', borderRadius: '12px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#d46b08', fontSize: '13px', fontWeight: 'bold' }}>⚙️ 학과 도서 자산 관리자 전용 제어 패널</h4>
          <form onSubmit={handleAddBook} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input 
              type="text" 
              placeholder="새 도서 자산 명칭 입력" 
              value={newBookTitle}
              onChange={(e) => setNewBookTitle(e.target.value)}
              style={{ flexGrow: 2, padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', minWidth: '200px' }}
            />
            <input 
              type="text" 
              placeholder="집필 저자명 입력" 
              value={newBookAuthor}
              onChange={(e) => setNewBookAuthor(e.target.value)}
              style={{ flexGrow: 1, padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', minWidth: '120px' }}
            />
            <button type="submit" style={{ backgroundColor: '#fa8c16', color: '#fff', border: 'none', borderRadius: '6px', padding: '8px 16px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>도서 자산 신규 편입</button>
          </form>
        </div>
      )}

      {/* 메인 데이터 레이아웃 (스플릿 그리드 프레임) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px', maxWidth: '1400px', margin: '0 auto' }}>
        
        {/* 보유 도서 자산 현황 섹션 */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '20px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', marginBottom: '15px', borderBottom: '2px solid #cbd5e1', paddingBottom: '8px' }}>📖 학과 보유 도서 인벤토리 목록</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {filteredBooks.map((book) => {
              const isRentedByAny = book.rentedUsers.length >= book.total;
              const isMyRent = book.rentedUsers.includes(currentUser?.id);

              return (
                <div key={book.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', border: '1px solid #e2e8f0', borderRadius: '10px', backgroundColor: isRentedByAny ? '#f8fafc' : '#ffffff', transition: 'all 0.15s ease-in-out' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1e293b' }}>{book.title}</div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>저자: {book.author}</div>
                    <div style={{ marginTop: '6px' }}>
                      <span style={{ fontSize: '11px', backgroundColor: '#e2e8f0', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                        잔여 보유량: {book.currentCount} / {book.total}권
                      </span>
                      {isMyRent && (
                        <span style={{ marginLeft: '6px', fontSize: '11px', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                          🔒 대여 중
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 세션 상태별 인터랙션 동적 버튼 매핑 */}
                  <div>
                    {currentUser ? (
                      isMyRent ? (
                        <button
                          onClick={() => handleReturnBook(book.id)}
                          style={{ backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '8px 16px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                          반납 처리
                        </button>
                      ) : (
                        <button
                          disabled={book.currentCount === 0}
                          onClick={() => handleRentBook(book.id)}
                          style={{ backgroundColor: book.currentCount === 0 ? '#cbd5e1' : '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '8px 16px', fontSize: '12px', fontWeight: 'bold', cursor: book.currentCount === 0 ? 'not-allowed' : 'pointer' }}
                        >
                          {book.currentCount === 0 ? '품절' : '대여 신청'}
                        </button>
                      )
                    ) : (
                      <span style={{ color: '#2563eb', fontSize: '12px', fontWeight: 'bold' }}>⚠️ 로그인 필요</span>
                    )}
                    {currentUser?.role === 'admin' && (
                      <button onClick={() => handleDeleteBook(book.id)} style={{ marginLeft: '8px', backgroundColor: '#fff', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: '6px', padding: '7px 10px', fontSize: '12px', cursor: 'pointer' }}>삭제</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 데이터베이스 트랜잭션 오퍼레이션 원장 로그 스트림 섹션 */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '20px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', maxHeight: '580px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', marginBottom: '15px', borderBottom: '2px solid #cbd5e1', paddingBottom: '8px' }}>
            🧾 스토리지 트랜잭션 로그 기록부 (지정 DB 실시간 쓰기 현황)
          </h3>
          
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
            {db.bookLogs && db.bookLogs.length > 0 ? (
              [...db.bookLogs].reverse().map((log, index) => (
                <div key={index} style={{ borderLeft: log.action === '대출' ? '4px solid #2563eb' : '4px solid #dc2626', backgroundColor: '#f8fafc', padding: '10px 12px', borderRadius: '0 6px 6px 0', fontSize: '12px', lineHeight: '1.4' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                    <span style={{ color: log.action === '대출' ? '#2563eb' : '#dc2626' }}>[{log.action}] {log.bookTitle}</span>
                    <span style={{ color: '#94a3b8', fontSize: '11px', fontWeight: 'normal' }}>{log.timestamp}</span>
                  </div>
                  <div style={{ color: '#475569', marginTop: '4px' }}>
                    수행 주체 ID: <strong>{log.userId}</strong> ({log.userName})
                  </div>
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', marginTop: '20px' }}>
                지정 스토리지 파이프라인에 동기화된 대출/반납 원장 로그가 없습니다.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}