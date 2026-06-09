import { useState } from 'react';

/**
 * @description 학과 통합 플랫폼 회원가입 제어 컴포넌트 (학번 기반 식별자, 전공 데이터 스키마 검증)
 * @param {Object[]} props.registeredUsers - 인메모리 배열 구조로 적재된 가입 유저 엔티티 리스트
 * @param {Function} props.setRegisteredUsers - 유저 엔티티 리스트 상태를 동적으로 갱신하는 함수
 */
export default function SignUp({ registeredUsers, setRegisteredUsers }) {
  /* -------------------------------------------------------------
   * 렉시컬 상태 관리 (Lexical States)
   * ------------------------------------------------------------- */
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState(''); 
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [major, setMajor] = useState('AI융합학과');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  /* -------------------------------------------------------------
   * 비즈니스 도메인 로직 (Business Domain Logics)
   * ------------------------------------------------------------- */

  /**
   * @description 신규 이용자 회원가입 폼 전송 이벤트 핸들러 및 유효성 체인
   * @param {Event} e - 폼 서브밋 이벤트 객체
   */
  const handleSignUpSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // 예외 검증 Guard 1: 예약어(admin) 아이디 선점 원천 차단
    if (studentId.toLowerCase() === 'admin') {
      setError('❌ admin 계정은 이미 시스템에 등록되어 있습니다.');
      return;
    }

    // 예외 검증 Guard 2: 학번 규격(숫자 9자리 고정) 정규식 체크
    const studentIdRegex = /^\d{9}$/;
    if (!studentIdRegex.test(studentId)) {
      setError('❌ 학번은 숫자로만 이루어진 9자리여야 합니다.');
      return;
    }

    // 예외 검증 Guard 3: 선행 가입 유저 배열 내 학번 식별자 중복 확인 (O(N) 선형 대조)
    const isDuplicate = registeredUsers.some(user => user.id === studentId);
    if (isDuplicate) {
      setError('❌ 이미 회원가입이 완료된 학번입니다.');
      return;
    }

    // 예외 검증 Guard 4: RFC 표준 기반 표준 이메일 주소 포맷 검증
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      setError('❌ 올바른 이메일 주소 형식을 입력해 주세요. (예: user@example.com)');
      return;
    }

    // 예외 검증 Guard 5: 공백 유무 및 영문/한글 이외의 특수기호/숫자 믹스 차단
    if (!name.trim() || /[^a-zA-Z가-힣]/.test(name)) {
      setError('❌ 이름은 공백이나 숫자, 특수문자가 포함될 수 없습니다.');
      return;
    }

    /**
     * @description 패스워드 복잡성 검증 전방탐색(Lookahead) 정규식
     * 규격: 영문 소문자, 대문자, 숫자, 키보드 표준 특수기호가 각각 최소 1개 이상 크로스 매칭된 8자 이상
     */
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    
    // 예외 검증 Guard 6: 패스워드 스키마 준수 여부 대조
    if (!passwordRegex.test(password)) {
      setError('❌ 비밀번호는 영문 대소문자, 숫자, 특수문자가 각각 최소 1개 이상 포함된 8자 이상이어야 합니다.');
      return;
    }

    // 예외 검증 Guard 7: 패스워드 확인 매칭 무결성 확인
    if (password !== confirmPassword) {
      setError('❌ 비밀번호와 비밀번호 확인 칸의 입력값이 일치하지 않습니다.');
      return;
    }

    // 정적 가드 조건 통과 시 데이터베이스 규격에 맞춰 새로운 객체 모델 엔티티 생성
    const newUser = {
      id: studentId,
      email: email,
      password: password, // 전역 관리 인터페이스 및 마스킹 버퍼 연동용 평문 필드
      name: name,
      major: major,
      role: 'user'
    };

    // 불변성(Immutability) 규칙을 준수한 상태 배열 확장 및 인터랙션 메시지 가동
    setRegisteredUsers([...registeredUsers, newUser]);
    setSuccess(`🎉 회원가입 성공! [${name}]님, 등록된 학번으로 로그인해 주세요.`);
    
    // 상태 파이프라인 버퍼 데이터 초기화
    setStudentId('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setName('');
  };

  /* -------------------------------------------------------------
   * 메인 사용자 인터페이스 레이아웃 (UI View Rendering)
   * ------------------------------------------------------------- */
  return (
    <div style={{ padding: '20px', border: '1px solid #ddd', borderRadius: '8px', maxWidth: '500px', backgroundColor: '#fff' }}>
      <h2>📝 통합 플랫폼 회원가입</h2>
      <form onSubmit={handleSignUpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>학번 (아이디로 사용)</label>
          <input type="text" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="예: 202612345" style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} required />
        </div>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>이메일 주소</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="예: knu@kangwon.ac.kr" style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} required />
        </div>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>이름</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="성명을 입력하세요" style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} required />
        </div>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>소속 전공/학과</label>
          <select value={major} onChange={(e) => setMajor(e.target.value)} style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}>
            <option value="AI융합학과">AI융합학과</option>
            <option value="컴퓨터공학과">컴퓨터공학과</option>
            <option value="사이버보안학과">사이버보안학과</option>
            <option value="디지털밀리터리학과">디지털밀리터리학과</option>
          </select>
        </div>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>비밀번호</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="대소문자/숫자/특수문자 조합 8자 이상" style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} required />
        </div>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>비밀번호 확인</label>
          <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="비밀번호 재입력" style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} required />
        </div>
        
        {/* 인라인 피드백 제어 상태 알림 프레임 */}
        {error && <p style={{ color: 'red', fontSize: '14px', margin: '4px 0' }}>{error}</p>}
        {success && <p style={{ color: 'green', fontSize: '14px', margin: '4px 0', fontWeight: 'bold' }}>{success}</p>}

        <button type="submit" style={{ padding: '10px', backgroundColor: '#007bff', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          회원가입 신청
        </button>
      </form>
    </div>
  );
}