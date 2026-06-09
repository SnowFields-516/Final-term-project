import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Login from './Login.jsx';
import SignUp from './SignUp.jsx';
import SmartRoom from './SmartRoom.jsx';
import Library from './Library.jsx';

/**
 * @description 애플리케이션 코어 루트 래퍼 컴포넌트
 * 라우팅 컨텍스트(BrowserRouter) 바인딩 및 전역 네비게이션 가동 부트스트랩
 */
export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

/**
 * @description 통합 플랫폼 메인 라우터 및 글로벌 데이터 오케스트레이터 컴포넌트
 * 주요 데이터 도메인의 최상위 상태 격상(State Lifting Up) 및 로컬스토리지 동기화 제어
 */
function AppContent() {
  const navigate = useNavigate();

  /* -------------------------------------------------------------
   * 전역 엔티티 상태 관리 (Global Liftoff States)
   * ------------------------------------------------------------- */
  
  // 1. 가입 회원 명부 데이터베이스 (초기값 누락 시 시스템 기본 시드 데이터 적재)
  const [registeredUsers, setRegisteredUsers] = useState(() => {
    const saved = localStorage.getItem('USERS_DATA');
    if (saved) return JSON.parse(saved);
    return [
      { id: 'admin', email: 'admin@kangwon.ac.kr', password: 'admin123', name: '시스템 최고 관리자', major: '사이버보안학과', role: 'admin' },
      { id: '202651600', email: 'minwoo@kangwon.ac.kr', password: 'Password123!', name: '서민우', major: 'AI융합학과', role: 'user' },
      { id: '202612345', email: 'gildong@kangwon.ac.kr', password: 'password123', name: '홍길동', major: 'AI융합학과', role: 'student' }
    ];
  });

  // 2. 현재 로그인 세션 활성화 유저 컨텍스트 (기본 데모 세션 설정)
  const [currentUser, setCurrentUser] = useState({
    id: "202612345",
    name: "홍길동",
    major: "AI융합학과",
    role: "student"
  });

  // 3. 스마트룸 좌석 점유 스키마 해시 맵 데이터 (부모 레이어로 상향 격상)
  const [seatsDataMap, setSeatsDataMap] = useState(() => {
    const saved = localStorage.getItem('SMART_ROOM_SEATS_MAP');
    return saved ? JSON.parse(saved) : {}; 
  });

  // 4. 도서 카탈로그 마스터 메타데이터 및 대여 트랜잭션 저장소
  const [books, setBooks] = useState(() => {
    const saved = localStorage.getItem('LIBRARY_BOOKS');
    if (saved) return JSON.parse(saved);
    return [
      { id: 1, title: "쉽게 배우는 소프트웨어 공학", author: "홍길동", publisher: "한빛아카데미", isBorrowed: false, borrowerId: null, borrowerName: null },
      { id: 2, title: "웹 프로그래밍 가이드", author: "이순신", publisher: "생능출판사", isBorrowed: false, borrowerId: null, borrowerName: null },
      { id: 3, title: "사이버 보안 개론", author: "강감찬", publisher: "정보보안사", isBorrowed: false, borrowerId: null, borrowerName: null }
    ];
  });

  /* -------------------------------------------------------------
   * 데이터 영속성 동기화 사이드 이펙트 (Side Effects - Persistence)
   * ------------------------------------------------------------- */
  
  // 가입 회원 명부 스토리지 동기화 파이프라인
  useEffect(() => {
    localStorage.setItem('USERS_DATA', JSON.stringify(registeredUsers));
  }, [registeredUsers]);

  // 스마트룸 예약 현황 해시 맵 스토리지 동기화 파이프라인
  useEffect(() => {
    localStorage.setItem('SMART_ROOM_SEATS_MAP', JSON.stringify(seatsDataMap));
  }, [seatsDataMap]);

  // 도서 대여 트랜잭션 레코드 스토리지 동기화 파이프라인
  useEffect(() => {
    localStorage.setItem('LIBRARY_BOOKS', JSON.stringify(books));
  }, [books]);

  /* -------------------------------------------------------------
   * 메인 레이아웃 및 뷰 렌더링 (UI View Rendering)
   * ------------------------------------------------------------- */
  return (
    <div style={{ padding: '30px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h1>스마트룸 & 도서 통합 플랫폼</h1>
      
      {/* 글로벌 상단 세션 인디케이터 바 */}
      <div style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px', marginBottom: '20px', textAlign: 'right' }}>
        {currentUser ? (
          <span>
            💚 <strong>{currentUser.name}</strong> 님 ({currentUser.major} / {currentUser.role}) 로그인 중 |{' '}
            <button onClick={() => setCurrentUser(null)}>로그아웃</button>
          </span>
        ) : (
          <span style={{ color: '#007bff', fontWeight: 'bold' }}>
            📢 현재 비로그인(게스트) 모드로 현황 조회만 가능합니다.
          </span>
        )}
      </div>

      {/* 내비게이션 라우팅 링크 바 */}
      <nav style={{ display: 'flex', gap: '15px', borderBottom: '2px solid #333', paddingBottom: '15px', marginBottom: '20px' }}>
        <Link to="/" style={{ textDecoration: 'none', color: '#333', fontWeight: 'bold' }}>홈</Link> |
        <Link to="/signup" style={{ textDecoration: 'none', color: '#333', fontWeight: 'bold' }}>회원가입</Link> |
        <Link to="/login" style={{ textDecoration: 'none', color: '#333', fontWeight: 'bold' }}>로그인</Link> |
        <Link to="/smartroom" style={{ textDecoration: 'none', color: '#007bff', fontWeight: 'bold' }}>스마트룸 현황 및 예약</Link> |
        <Link to="/library" style={{ textDecoration: 'none', color: '#007bff', fontWeight: 'bold' }}>도서 보유 현황 및 대여</Link>
      </nav>

      {/* 라우팅 컴포넌트 마운트 트리 분기 */}
      <Routes>
        <Route path="/" element={
          <div style={{ padding: '20px', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
            <h2>🏠 스마트룸 & 도서 통합 플랫폼 포털</h2>
            <p>우리 플랫폼은 비회원에게도 스마트룸 예약 현황 및 도서 보유 현황을 투명하게 공개하고 있습니다.</p>
          </div>
        } />
        <Route path="/signup" element={<SignUp registeredUsers={registeredUsers} setRegisteredUsers={setRegisteredUsers} />} />
        <Route path="/login" element={<Login registeredUsers={registeredUsers} setCurrentUser={setCurrentUser} />} />
        
        {/* 스마트룸 라우트: 격상된 상태 및 SPA 전용 선언적 내비게이션 핸들러 바인딩 */}
        <Route path="/smartroom" element={
          <SmartRoom 
            currentUser={currentUser} 
            seatsDataMap={seatsDataMap} 
            setSeatsDataMap={setSeatsDataMap}
            onRedirectToLogin={() => navigate('/login')} 
          />
        } />
        
        <Route path="/library" element={<Library currentUser={currentUser} books={books} setBooks={setBooks} />} />
      </Routes>
    </div>
  );
}