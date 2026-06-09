import { useState } from 'react';

/**
 * @description 사용자 통합 인증 허브 컴포넌트 (회원가입, 로그인, 세션 파괴 및 어드민 뷰 제어)
 * @param {Object} props.usersMap - 고유 식별자(ID)를 Key로 하는 인메모리 유저 엔티티 맵 객체
 * @param {Function} props.setUsersMap - 유저 데이터베이스 맵 갱신을 위한 상태 변환 함수
 * @param {string} props.currentUser - 현재 활성화된 세션의 사용자 고유 ID 값
 * @param {Function} props.setCurrentUser - 전역 세션 ID를 변경 및 파괴하는 상태 변환 함수
 * @param {Function} props.onAuthSuccess - 인증 성공(로그인) 시 트리거되는 후속 인터랙션 콜백 함수
 */
export default function AuthCenter({ usersMap, setUsersMap, currentUser, setCurrentUser, onAuthSuccess }) {
  /* -------------------------------------------------------------
   * 렉시컬 상태 관리 (Lexical States)
   * ------------------------------------------------------------- */
  // 회원가입(Register) 폼 전용 로컬 상태
  const [regId, setRegId] = useState('');
  const [regPw, setRegPw] = useState('');
  const [regName, setRegName] = useState('');

  // 로그인(Login) 폼 전용 로컬 상태
  const [loginId, setLoginId] = useState('');
  const [loginPw, setLoginPw] = useState('');

  /* -------------------------------------------------------------
   * 비즈니스 도메인 로직 (Business Domain Logics)
   * ------------------------------------------------------------- */

  /**
   * @description 신규 계정 등록 트랜잭션 및 정규식 기반 데이터 무결성 검증 가드
   */
  const handleRegister = (e) => {
    e.preventDefault();
    
    // 예외 검증 Guard 1: 필수 누락 필드 검사
    if (!regId.trim() || !regPw.trim() || !regName.trim()) {
      alert('⚠️ 모든 항목을 빠짐없이 입력해주세요.');
      return;
    }

    // 예외 검증 Guard 2: 데이터베이스 내 동일 식별자 존재 여부 및 예약어(admin) 선점 차단
    if (usersMap[regId] || regId.toLowerCase() === 'admin') {
      alert('⚠️ 이미 등록되어 사용 중이거나 선점된 아이디입니다.');
      return;
    }

    /**
     * @description 패스워드 복잡성 검증 정규식
     * 규격: 영문 소문자, 대문자, 숫자, 특수문자가 각각 1개 이상 교차 포함된 최소 8자 이상
     */
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;

    // 예외 검증 Guard 3: 비밀번호 복잡도 스키마 준수 여부 대조
    if (!passwordRegex.test(regPw)) {
      alert('⚠️ 비밀번호는 영문 대소문자, 숫자, 특수문자가 각각 최소 1개 이상 포함된 8자 이상이어야 합니다.');
      return;
    }

    // 인메모리 유저 해시 맵에 새 인스턴스 영속화 (일반 유저 역할 권한 'user' 자동 부여)
    setUsersMap(prev => ({
      ...prev,
      [regId]: {
        userId: regId,
        userPassword: regPw,
        userName: regName,
        role: 'user',
        registeredAt: new Date().toLocaleString()
      }
    }));

    alert(`🎉 회원가입 성공! [${regName}]님, 방금 생성하신 계정으로 로그인을 해주세요.`);
    
    // 폼 상태 데이터 초기화 및 자율 편의성 컨텍스트 포커싱
    setLoginId(regId);
    setRegId('');
    setRegPw('');
    setRegName('');
  };

  /**
   * @description 등록된 해시 맵 데이터 대조 기반 사용자 인증 및 세션 활성화
   */
  const handleLogin = (e) => {
    e.preventDefault();
    const targetUser = usersMap[loginId];

    // 예외 검증 Guard 1: 데이터베이스 색인 실패(미존재 식별자) 처리
    if (!targetUser) {
      alert('⚠️ 등록되지 않은 아이디입니다. 회원가입을 먼저 진행해주세요.');
      return;
    }

    // 예외 검증 Guard 2: 비밀번호 필드 평문 일치 여부 대조
    if (targetUser.userPassword !== loginPw) {
      alert('⚠️ 비밀번호가 틀렸습니다. 다시 확인해주세요.');
      return;
    }

    // 세션 컨텍스트 식별자 주입 및 가동
    setCurrentUser(targetUser.userId);
    alert(`🔑 인증 완료! [${targetUser.userName}]님, 시스템 세션이 가동됩니다.`);
    setLoginPw('');
    
    // 후속 컨텍스트 바인딩 콜백 함수 트리거
    if (typeof onAuthSuccess === 'function') {
      onAuthSuccess();
    }
  };

  /**
   * @description 현재 세션 식별자 파괴 및 인증 컨텍스트 해제
   */
  const handleLogout = () => {
    setCurrentUser('');
    alert('🔒 안전하게 로그아웃 되었습니다.');
  };

  // 현재 활성화된 세션의 최고 관리자(Admin) 권한 판별 평가식
  const isAdminSession = currentUser && usersMap[currentUser]?.role === 'admin';

  /* -------------------------------------------------------------
   * 메인 사용자 인터페이스 레이아웃 (UI View Rendering)
   * ------------------------------------------------------------- */
  return (
    <div style={{ padding: '40px 20px', backgroundColor: '#f1f5f9', minHeight: '85vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '30px', maxWidth: '960px', margin: '0 auto' }}>
        
        {/* 좌측 패널 콘텐트: 세션 활성화 뷰 또는 로그인 양식 제어 */}
        <div style={{ background: '#fff', padding: '30px', borderRadius: '166px', borderRadius: '16px', boxSizing: 'border-box', width: '48%', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05), 0 4px 6px -2px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
          {currentUser ? (
            /* 대시보드 형태의 활성 세션 상태 메타데이터 메인 프레임 */
            <div style={{ textAlign: 'center', padding: '25px 0' }}>
              <div style={{ fontSize: '48px', marginBottom: '15px' }}>👤</div>
              <h4 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '18px', fontWeight: 'bold' }}>온라인 인증 세션 활성화</h4>
              
              <p style={{ fontSize: '14px', color: '#475569', lineHeight: '1.6', background: '#f8fafc', padding: '15px', borderRadius: '10px', border: '1px solid #e2e8f0', marginTop: '15px', textAlign: 'left' }}>
                • <b>접속 계정 고유 ID</b>: {currentUser}<br />
                • <b>사용자 등록 이름</b>: {usersMap[currentUser]?.userName} 님<br />
                • <b>시스템 계정 권한</b>: <span style={{ color: isAdminSession ? '#dc2626' : '#2563eb', fontWeight: 'bold' }}>{usersMap[currentUser]?.role?.toUpperCase()}</span><br />
                • <b>시스템 가입 시간</b>: {usersMap[currentUser]?.registeredAt}
              </p>
              
              <button onClick={handleLogout} style={{ marginTop: '25px', width: '100%', padding: '12px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 4px 6px rgba(220, 38, 38, 0.15)' }}>
                로그아웃 (세션 폐기)
              </button>
            </div>
          ) : (
            /* 세션 미수립 시 노출되는 로그인 폼 구조 */
            <form onSubmit={handleLogin}>
              <h4 style={{ margin: '0 0 6px 0', color: '#0f172a', fontSize: '17px', fontWeight: 'bold' }}>🔐 사용자 계정 로그인</h4>
              <p style={{ margin: '0 0 20px 0', fontSize: '12px', color: '#64748b' }}>테스트용 어드민 계정 계정 ID: <code style={{ background: '#f1f5f9', padding: '2px 4px', borderRadius: '4px' }}>admin</code> / PW: <code style={{ background: '#f1f5f9', padding: '2px 4px', borderRadius: '4px' }}>password123</code></p>
              
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#334155', marginBottom: '6px', fontWeight: 'bold' }}>아이디 (ID)</label>
                <input type="text" value={loginId} onChange={(e) => setLoginId(e.target.value)} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', boxSizing: 'border-box', fontSize: '13px' }} placeholder="아이디 입력" required />
              </div>
              
              <div style={{ marginBottom: '22px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: '#334155', marginBottom: '6px', fontWeight: 'bold' }}>비밀번호 (Password)</label>
                <input type="password" value={loginPw} onChange={(e) => setLoginPw(e.target.value)} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', boxSizing: 'border-box', fontSize: '13px' }} placeholder="비밀번호 입력" required />
              </div>
              
              <button type="submit" style={{ width: '100%', padding: '12px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 4px 6px rgba(37, 99, 235, 0.15)' }}>
                인증 및 로그인 실행
              </button>
            </form>
          )}
        </div>

        {/* 우측 패널 콘텐트: 신규 계정 등록 폼 */}
        <div style={{ background: '#fff', padding: '30px', borderRadius: '16px', boxSizing: 'border-box', width: '48%', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05), 0 4px 6px -2px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
          <form onSubmit={handleRegister}>
            <h4 style={{ margin: '0 0 6px 0', color: '#0f172a', fontSize: '17px', fontWeight: 'bold' }}>📝 신규 이용자 회원가입</h4>
            <p style={{ margin: '0 0 20px 0', fontSize: '12px', color: '#64748b' }}>등록한 정보는 시스템 실행 중에 회원 관리 데이터로 적재됩니다.</p>
            
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#334155', marginBottom: '6px', fontWeight: 'bold' }}>생성할 고유 아이디</label>
              <input type="text" value={regId} onChange={(e) => setRegId(e.target.value)} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', boxSizing: 'border-box', fontSize: '13px' }} placeholder="중복 안 되는 고유 식별자 ID" required />
            </div>
            
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#334155', marginBottom: '6px', fontWeight: 'bold' }}>비밀번호 설정</label>
              <input type="password" value={regPw} onChange={(e) => setRegPw(e.target.value)} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', boxSizing: 'border-box', fontSize: '13px' }} placeholder="로그인에 사용할 비밀번호" required />
            </div>
            
            <div style={{ marginBottom: '22px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: '#334155', marginBottom: '6px', fontWeight: 'bold' }}>이용자 실명 또는 닉네임</label>
              <input type="text" value={regName} onChange={(e) => setRegName(e.target.value)} style={{ width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '8px', boxSizing: 'border-box', fontSize: '13px' }} placeholder="홍길동" required />
            </div>
            
            <button type="submit" style={{ width: '100%', padding: '12px', background: '#0d9488', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', boxShadow: '0 4px 6px rgba(13, 148, 136, 0.15)' }}>
              새로운 계정 등록 및 저장
            </button>
          </form>
        </div>

      </div>

      {/* 최고 관제 권한 분기 세션 레이아웃 (Admin Control Center) */}
      {isAdminSession && (
        <div style={{ maxWidth: '960px', margin: '40px auto 0 auto', padding: '25px', background: '#fff', borderRadius: '16px', border: '2px solid #ef4444', boxShadow: '0 4px 20px rgba(239, 68, 68, 0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px', borderBottom: '2px solid #fecaca', paddingBottom: '10px' }}>
            <span style={{ fontSize: '20px' }}>👥</span>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#991b1b' }}>[어드민 제어 센터] 전체 가입 회원 정보 총괄 명부</h3>
            <span style={{ background: '#fee2e2', color: '#991b1b', fontSize: '11px', padding: '2px 8px', borderRadius: '12px', fontWeight: 'bold', marginLeft: 'auto' }}>보안 등급 고도화 활성</span>
          </div>
          
          <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 15px 0', lineHeight: '1.4' }}>※ 최고 관리자 화면에서도 회원의 비밀번호는 일관된 길이 고정 마스크(<code>******</code>) 처리되어 안전하게 은폐됩니다.</p>
          
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                <th style={{ padding: '10px 12px', fontWeight: 'bold' }}>아이디 (ID)</th>
                <th style={{ padding: '10px 12px', fontWeight: 'bold' }}>비밀번호 (보안 마스킹)</th>
                <th style={{ padding: '10px 12px', fontWeight: 'bold' }}>사용자 성명</th>
                <th style={{ padding: '10px 12px', fontWeight: 'bold' }}>계정 등급</th>
                <th style={{ padding: '10px 12px', fontWeight: 'bold' }}>가입 일자</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(usersMap).map((user) => (
                <tr key={user.userId} style={{ borderBottom: '1px solid #edf2f7', color: '#1e293b' }}>
                  <td style={{ padding: '12px', fontWeight: 'bold', color: '#0f172a' }}>{user.userId}</td>
                  <td style={{ padding: '12px', fontFamily: 'monospace', color: '#ef4444', letterSpacing: '2px', fontWeight: 'bold' }}>******</td>
                  <td style={{ padding: '12px' }}>{user.userName}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ background: user.role === 'admin' ? '#fee2e2' : '#e0f2fe', color: user.role === 'admin' ? '#991b1b' : '#0369a1', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                      {user.role?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '12px', color: '#64748b', fontSize: '12px' }}>{user.registeredAt || '시스템 기본 데이터'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}