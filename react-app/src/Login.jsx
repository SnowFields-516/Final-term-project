import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Login({ registeredUsers, setCurrentUser }) {
  /**
   * @description 사용자 입력 제어 및 예외 메시지 바인딩을 위한 렉시컬 상태 관리
   */
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  /**
   * @description 로그인 폼 서브밋 핸들러 및 사용자 인증 비즈니스 로직
   * 상위 계층에서 전달된 사용자 레코드 배열을 탐색하여 식별 정보 및 비밀번호 무결성을 검증합니다.
   */
  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setError('');

    // 🔍 1차 검증(가드 로직): 등록된 사용자 풀(Pool)에서 입력된 고유 ID(학번) 색인 및 존재 여부 판별
    const targetUser = registeredUsers.find(user => user.id === studentId);

    if (!targetUser) {
      setError('❌ 등록되지 않은 학번입니다. 회원가입을 진행해 주세요.');
      return;
    }

    // 🔒 2차 검증(가드 로직): 색인된 사용자 인스턴스의 비밀번호 필드 일치 여부 검사
    if (targetUser.password !== password) {
      setError('❌ 비밀번호가 올바르지 않습니다.');
      return;
    }

    // 🎉 3차 인증 통과: 전역 세션 컨텍스트(currentUser)에 인증 유저 엔티티 주입 및 세션 활성화
    setCurrentUser(targetUser);
    alert(`🔑 인증 완료! ${targetUser.name}님 환영합니다.`);
    
    // 🔄 라우팅 제어: 인증 세션 수립 완료 후 메인 인덱스 경로('/')로 브라우저 콘텍스트 이동
    navigate('/');
  };

  return (
    <div style={{ padding: '20px', border: '1px solid #ddd', borderRadius: '8px', maxWidth: '400px', backgroundColor: '#fff', margin: '0 auto' }}>
      <h2>🔐 통합 플랫폼 로그인</h2>
      
      {/* 사용자 인증 가드 실행을 위한 폼 레이아웃 */}
      <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        
        {/* 고유 식별자(ID) 입력 필드 */}
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>학번 (아이디)</label>
          <input 
            type="text" 
            value={studentId} 
            onChange={(e) => setStudentId(e.target.value)} 
            placeholder="학번 9자리 입력" 
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} 
            required 
          />
        </div>
        
        {/* 인증 비밀번호 입력 필드 */}
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>비밀번호</label>
          <input 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            placeholder="비밀번호 입력" 
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} 
            required 
          />
        </div>

        {/* 유효성 검증 실패 시 예외 메시지 렌더링 구역 */}
        {error && <p style={{ color: 'red', fontSize: '14px', margin: '4px 0' }}>{error}</p>}

        {/* 서브밋 트리거 인터랙션 버튼 */}
        <button type="submit" style={{ padding: '10px', backgroundColor: '#007bff', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          로그인 인증
        </button>
      </form>
    </div>
  );
}