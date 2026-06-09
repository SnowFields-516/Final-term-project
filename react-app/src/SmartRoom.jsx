import { useState, useEffect } from 'react';

/**
 * @description 스마트 강의실/스터디룸 좌석 배정 및 실시간 예약 제어 컴포넌트
 * @param {Object} props.currentUser - 현재 로그인된 사용자 세션 객체
 * @param {Function} props.onRedirectToLogin - 미인증 유저 접근 시 로그인 페이지 라우팅 제어 함수
 */
export default function SmartRoom({ currentUser, onRedirectToLogin }) {
  /* -------------------------------------------------------------
   * 렉시컬 상태 관리 (Lexical States)
   * ------------------------------------------------------------- */
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());

  // 트랜잭션 및 유효성 검증 가드용 모달 제어 상태
  const [bookingStart, setBookingStart] = useState(null); 
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingEndTime, setPendingEndTime] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [targetCancelTime, setTargetCancelTime] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  /* -------------------------------------------------------------
   * 유틸리티 및 헬퍼 함수 (Utility & Helper Functions)
   * ------------------------------------------------------------- */
  
  /**
   * @description Date 객체를 YYYY-MM-DD 포맷의 문자열로 변환
   */
  const formatDateStr = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  /**
   * @description 24시간을 30분 단위(총 48개 슬롯)의 고유 키 배열로 생성
   */
  const timeSlots = Array.from({ length: 48 }, (_, i) => {
    const h = Math.floor(i / 2);
    const m = i % 2 === 0 ? '00' : '30';
    return `${String(h).padStart(2, '0')}:${m}`;
  });

  /**
   * @description 현재 시각을 기준으로 가장 가까운 하위 30분 단위 타임슬롯 매핑
   */
  const getRefTimeSlot = (date) => {
    const h = date.getHours();
    const m = date.getMinutes() >= 30 ? '30' : '00';
    return `${String(h).padStart(2, '0')}:${m}`;
  };

  /**
   * @description HH:MM 포맷 of 시간 문자열을 연산이 용이한 정수형 분(Minutes) 단위로 변환
   */
  const timeToMinutes = (timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };

  /* -------------------------------------------------------------
   * 데이터 영속성 레이어 (Data Persistence Layer - LocalStorage DB)
   * ------------------------------------------------------------- */
  const [globalReservations, setGlobalReservations] = useState(() => {
    const saved = localStorage.getItem('SMART_ROOM_DATABASE');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.reservations && parsed.reservations.length > 0) {
          return parsed.reservations;
        }
      } catch (e) {
        console.error('Database parsing error:', e);
      }
    }

    // 초기 실행 또는 초기화 시 전역 DB 더미 데이터 인젝션 모델 설정
    const now = new Date();
    const todayStr = formatDateStr(now);
    const currentSlot = getRefTimeSlot(now);
    
    // 예약 상태(Reserved) 시뮬레이션을 위한 40분 오프셋 시간 계산
    const fortyMinsLater = new Date(now.getTime() + 40 * 60 * 1000);
    const reservedSlot = getRefTimeSlot(fortyMinsLater);

    return [
      { userId: 'anotherUser1', seatId: 6, date: todayStr, time: currentSlot },
      { userId: 'anotherUser2', seatId: 3, date: todayStr, time: reservedSlot }
    ];
  });

  // 1주일 기준의 동적 캘린더 탭 메타데이터 생성
  const dateTabs = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    const weekNames = ['일', '월', '화', '수', '목', '금', '토'];
    d.setDate(d.getDate() + i);
    return {
      dateObject: d,
      dateStr: formatDateStr(d),
      label: `${d.getDate()}일(${weekNames[d.getDay()]})`,
      isToday: i === 0
    };
  });

  const currentSelectedDateStr = formatDateStr(selectedDate);
  const activeUserId = currentUser?.id || 'AnonymousGuest';

  /* -------------------------------------------------------------
   * 부수 효과 처리 (Side Effects)
   * ------------------------------------------------------------- */
  
  // 1초 주기의 크론 스케줄링 대용 시각 동기화 타이머
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 예약 상태 스토리지 엔티티 동기화 (Data Archiving)
  useEffect(() => {
    const saved = localStorage.getItem('SMART_ROOM_DATABASE');
    const existing = saved ? JSON.parse(saved) : {};
    existing.reservations = globalReservations;
    localStorage.setItem('SMART_ROOM_DATABASE', JSON.stringify(existing));
  }, [globalReservations]);

  /* -------------------------------------------------------------
   * 비즈니스 도메인 로직 (Business Domain Logics)
   * ------------------------------------------------------------- */

  /**
   * @description 현재 시각 파라미터를 기반으로 26개 좌석의 실시간 상태(Available, Occupied, Reserved) 연산
   */
  const computeSeats = () => {
    const todayStr = formatDateStr(currentTime);
    const currentSlotStr = getRefTimeSlot(currentTime);
    const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();

    return Array.from({ length: 26 }, (_, i) => {
      const seatId = i + 1;
      const seatReservations = globalReservations.filter(r => r.seatId === seatId);

      // 조건 A (Occupied): 현 시점 기준 동일 날짜 및 타임슬롯에 데이터가 선점되었는가
      const isOccupiedNow = seatReservations.some(r => r.date === todayStr && r.time === currentSlotStr);

      // 조건 B (Reserved): 동일 날짜 미래 시점 중 '현재 시간 기준 60분 이내'의 임박한 예약인가
      const isReservedSoon = seatReservations.some(r => {
        if (r.date !== todayStr) return false;
        const resMin = timeToMinutes(r.time);
        return resMin > currentMinutes && resMin <= currentMinutes + 60;
      });

      let status = 'Available';
      if (isOccupiedNow) status = 'Occupied';
      else if (isReservedSoon) status = 'Reserved';

      const reservedTimes = seatReservations.map(r => `${r.date}/${r.time}`);
      const myReservedTimes = seatReservations.filter(r => r.userId === activeUserId).map(r => `${r.date}/${r.time}`);

      return { id: seatId, status, reservedTimes, myReservedTimes };
    });
  };

  const currentSeats = computeSeats();
  const currentSelectedSeatInfo = selectedSeat ? currentSeats.find(s => s.id === selectedSeat.id) : null;

  /**
   * @description 접근 제한 권한 검증 및 타임라인 제어 컨텍스트 활성화 Guard
   */
  const checkAuthAndOpenSchedule = (seat) => {
    if (!currentUser) {
      setShowAuthModal(true);
      return;
    }
    setSelectedSeat(seat);
    setBookingStart(null);
  };

  /**
   * @description 현 시점 기준 과거 타임슬롯 여부를 판별하여 무효 인터랙션 차단 Guard
   */
  const isTimePassed = (timeStr) => {
    const todayStr = formatDateStr(new Date());
    if (currentSelectedDateStr < todayStr) return true;
    if (currentSelectedDateStr > todayStr) return false;

    const [slotHour, slotMin] = timeStr.split(':').map(Number);
    const currentHour = currentTime.getHours();
    const currentMinute = currentTime.getMinutes();
    
    if (currentHour > slotHour) return true;
    if (currentHour === slotHour && currentMinute >= slotMin) return true;
    return false;
  };

  /**
   * @description 타임슬롯 클릭 이벤트 분기 처리 및 다중 예약 구간 정합성 검증 가드
   */
  const handleTimeClick = (time) => {
    const fullTimeKey = `${currentSelectedDateStr}/${time}`;
    const isMyReservation = currentSelectedSeatInfo?.myReservedTimes?.includes(fullTimeKey);

    // 본인 예약 건일 경우 취소 트랜잭션 파이프라인으로 전환
    if (isMyReservation) {
      setTargetCancelTime(time);
      setShowCancelModal(true);
      return;
    }

    // 토글 바인딩 해제
    if (bookingStart === time) {
      setBookingStart(null);
      return;
    }

    // 시작점 설정
    if (!bookingStart) {
      setBookingStart(time);
      return;
    }

    const startMin = timeToMinutes(bookingStart);
    const endMin = timeToMinutes(time);

    // 예외 검증 Guard 1: 시간 축의 역전 여부 검사
    if (endMin <= startMin) {
      alert('⚠️ 이용 종료 시간은 시작 시간보다 이후여야 합니다.');
      return;
    }
    
    // 예외 검증 Guard 2: 최소 가용 트랜잭션 블록 규격 검증 (1시간 이상)
    if (endMin - startMin < 60) {
      alert('⚠️ 이용 가능 시간은 최소 1시간(60분)입니다.');
      return;
    }

    // 예외 검증 Guard 3: 지정 범위 내 타인 예약 선점 여부 대조 (동시성 정합성 확보)
    const hasConflict = currentSelectedSeatInfo?.reservedTimes.some(resFullStr => {
      if (currentSelectedSeatInfo?.myReservedTimes?.includes(resFullStr)) return false;
      const [resDate, resTime] = resFullStr.split('/');
      if (resDate !== currentSelectedDateStr) return false;
      const resMin = timeToMinutes(resTime);
      return resMin >= startMin && resMin < endMin;
    });

    if (hasConflict) {
      alert('⚠️ 선택하신 시간 범위 사이에 다른 사람이 선점한 타임슬롯이 있습니다.');
      return;
    }

    setPendingEndTime(time);
    setShowConfirmModal(true);
  };

  /**
   * @description 예약 트랜잭션 확정 및 상태 데이터베이스 반영
   */
  const confirmReservation = () => {
    const startMin = timeToMinutes(bookingStart);
    const endMin = timeToMinutes(pendingEndTime);
    const newBookings = [];
    
    timeSlots.forEach(slot => {
      const slotMin = timeToMinutes(slot);
      if (slotMin >= startMin && slotMin <= endMin) {
        newBookings.push({
          userId: activeUserId,
          seatId: selectedSeat.id,
          date: currentSelectedDateStr,
          time: slot
        });
      }
    });

    setGlobalReservations(prev => [...prev, ...newBookings]);
    setShowConfirmModal(false);
    setBookingStart(null);
    setPendingEndTime(null);
  };

  /**
   * @description 예약 취소 트랜잭션 확정 및 엔티티 제거
   */
  const confirmCancellation = () => {
    if (!targetCancelTime || !currentSelectedSeatInfo) return;
        
    setGlobalReservations(prev => prev.filter(r => 
      !(r.seatId === selectedSeat.id && 
        r.userId === activeUserId && 
        r.date === currentSelectedDateStr && 
        r.time === targetCancelTime)
    ));

    setShowCancelModal(false);
    setTargetCancelTime(null);
  };

  /**
   * @description 상태별 도메인 색상 팔레트 추출기 (UI/UX 뷰 템플릿 결합도 분리)
   */
  const getSeatStyles = (seat) => {
    if (!seat) return { borderColor: '#22c55e', backgroundColor: '#f0fdf4', color: '#16a34a' };
    
    if (seat.status === 'Occupied') {
      return { borderColor: '#ef4444', backgroundColor: '#fef2f2', color: '#dc2626' }; // Occupied: 레드 스키마
    }
    if (seat.status === 'Reserved') {
      return { borderColor: '#eab308', backgroundColor: '#fef9c3', color: '#ca8a04' }; // Reserved: 옐로우 스키마
    }
    return { borderColor: '#22c55e', backgroundColor: '#f0fdf4', color: '#16a34a' }; // Available: 그린 스키마
  };

  /**
   * @description 모듈화된 개별 좌석 컴포넌트 렌더링 로직
   */
  const renderSeat = (id) => {
    const seat = currentSeats.find(s => s.id === id);
    if (!seat) return null;

    const styles = getSeatStyles(seat);

    return (
      <div
        key={id}
        onClick={() => checkAuthAndOpenSchedule(seat)}
        style={{
          border: `1px solid ${styles.borderColor}`,
          backgroundColor: styles.backgroundColor,
          borderRadius: '8px',
          padding: '12px 0',
          textAlign: 'center',
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'all 0.15s ease-in-out',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
        }}
      >
        <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e293b' }}>{id}번</div>
        <div style={{ fontSize: '11px', color: styles.color, marginTop: '4px', fontWeight: 'bold' }}>
          {seat.status}
        </div>
      </div>
    );
  };

  /* -------------------------------------------------------------
   * 메인 사용자 인터페이스 레이아웃 (UI View Rendering)
   * ------------------------------------------------------------- */
  return (
    <div style={{ padding: '20px', fontFamily: '"Pretendard", sans-serif', backgroundColor: '#f1f5f9', minHeight: '100vh' }}>
      
      {/* 🏛️ 상단 종합 스마트 관제반 헤더 바 */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', marginBottom: '15px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
            🏢 종합 좌석 현황
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px', color: '#64748b' }}>
            <span>⏰ 현재 시각: <strong style={{ color: '#2563eb' }}>{currentTime.toLocaleTimeString()}</strong></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '5px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e' }}/>사용 가능</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#eab308' }}/>예약됨</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }}/>사용중</span>
            </div>
          </div>
        </div>
        
        <div style={{ backgroundColor: currentUser ? '#e0f2fe' : '#f1f5f9', padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 'bold', color: currentUser ? '#0369a1' : '#64748b', border: currentUser ? '1px solid #bae6fd' : '1px solid #cbd5e1' }}>
          👤 접속 계정: <span style={{ textDecoration: currentUser ? 'underline' : 'none', cursor: currentUser ? 'pointer' : 'default' }}>{currentUser ? `${currentUser.name} [${currentUser.id}]` : '로그인 필요 (게스트)'}</span>
        </div>
      </div>

      {/* 🗺️ 종합 배치도 메인 판넬 프레임 */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '25px', maxWidth: '1000px', margin: '0 auto', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
        
        {/* UPPER AREA 구역 */}
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '15px', marginBottom: '20px', position: 'relative' }}>
          <div style={{ textAlign: 'center', fontSize: '12px', fontWeight: 'bold', color: '#475569', marginBottom: '15px' }}>
            🎓 UPPER AREA : 개인 집중 및 자율 스터디
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
            {/* 개방형 오픈형 개인존 */}
            <div style={{ border: '1px solid #cbd5e1', borderRadius: '10px', padding: '12px', position: 'relative' }}>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#059669', textAlign: 'center', marginBottom: '10px' }}>🧪 개방형 오픈형 개인존 (6석)</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {[9, 10, 11, 12, 13, 14].map(id => renderSeat(id))}
              </div>
            </div>

            {/* 파티션형 고집중 칸막이존 */}
            <div style={{ border: '1px solid #cbd5e1', borderRadius: '10px', padding: '12px' }}>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#dc2626', textAlign: 'center', marginBottom: '10px' }}>🔒 고집중 개인 칸막이존 (12석)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                {[15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26].map(id => renderSeat(id))}
              </div>
            </div>
          </div>
        </div>

        {/* 중앙 통로 바 */}
        <div style={{ backgroundColor: '#e2e8f0', borderRadius: '6px', padding: '6px 0', textAlign: 'center', fontSize: '11px', fontWeight: 'bold', color: '#475569', letterSpacing: '1px', marginBottom: '20px' }}>
          ▲ 개인존 입장 복도 (PRIVATE AISLE) ▲
        </div>

        {/* LOWER AREA 구역 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 1fr', gap: '15px', marginBottom: '20px' }}>
          
          {/* 노트북 전용 충전 바 테이블 */}
          <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '12px', padding: '15px' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#0284c7', textAlign: 'center', marginBottom: '12px' }}>💻 노트북 전용 테이블 (4석)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[1, 2, 3, 4].map(id => renderSeat(id))}
            </div>
          </div>

          {/* 중앙 매개 로비 기둥 복도 */}
          <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '10px 0', textAlign: 'center', fontSize: '11px', fontWeight: 'bold', color: '#64748b' }}>
            <div>⬆️<br/>개인존</div>
            <div style={{ borderTop: '1px dashed #cbd5e1', borderBottom: '1px dashed #cbd5e1', padding: '15px 4px', backgroundColor: '#e2e8f0', fontSize: '10px', lineHeight: '1.4', color: '#334155' }}>
              ◀ 노트북 존<br/>중앙 통로<br/>다인룸 ▶
            </div>
            <div>⬇️<br/>라운지</div>
          </div>

          {/* 협업 전용 그룹 다인 미팅룸 */}
          <div style={{ backgroundColor: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '12px', padding: '15px' }}>
            <div style={{ fontSize: '11px', fontWeight: 'bold', color: '#4f46e5', textAlign: 'center', marginBottom: '12px' }}>👥 협업 전용 그룹 다인 미팅룸 (4석)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[5, 6, 7, 8].map(id => renderSeat(id))}
            </div>
          </div>
        </div>

        {/* 하단 허브 컴포넌트 */}
        <div style={{ backgroundColor: '#e2e8f0', borderRadius: '6px', padding: '6px 0', textAlign: 'center', fontSize: '11px', fontWeight: 'bold', color: '#475569', letterSpacing: '1px', marginBottom: '15px' }}>
          ▼ MAIN CONCOURSE (출입구 게이트 허브) ▼
        </div>

        {/* 하단 푸터 바 디자인 */}
        <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '15px', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '15px' }}>
          <button style={{ backgroundColor: '#0f172a', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '10px 0', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: '10px', color: '#f97316', marginBottom: '2px' }}>▌ SMART GATE</span>
            지정 진입로 →
          </button>
          <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
            <strong style={{ color: '#16a34a' }}>🌴 중앙 휴식 공간</strong><br/>
            이 영역은 자유 이동 통로입니다. 사전 예약 없이 자유롭게 통행 가능합니다.
          </div>
        </div>

      </div>

      {/* 🗓️ 타임 스케줄 예약 모달창 레이아웃 */}
      {selectedSeat && currentSelectedSeatInfo && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 5000 }}>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', maxWidth: '720px', width: '94%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0', marginBottom: '12px' }}>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 'bold' }}>📅 타임 라인 제어 — [{selectedSeat.id}번 좌석 (기본 예약 시간은 1시간 입니다)]</h4>
              <button onClick={() => { setSelectedSeat(null); setBookingStart(null); }} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '20px', cursor: 'pointer' }}>✕</button>
            </div>

            {/* 일주일 달력 탭 */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', overflowX: 'auto' }}>
              {dateTabs.map((tab) => {
                const isCurrentTab = currentSelectedDateStr === tab.dateStr;
                return (
                  <button
                    key={tab.dateStr}
                    onClick={() => { setSelectedDate(tab.dateObject); setBookingStart(null); }}
                    style={{ padding: '6px 12px', fontSize: '12px', borderRadius: '20px', cursor: 'pointer', border: isCurrentTab ? '1px solid #2563eb' : '1px solid #cbd5e1', backgroundColor: isCurrentTab ? '#2563eb' : '#fff', color: isCurrentTab ? '#fff' : '#475569', fontWeight: 'bold' }}
                  >
                    {tab.isToday ? `🔥 오늘` : tab.label}
                  </button>
                );
              })}
            </div>

            {/* 슬롯 출력 */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {timeSlots.map((time, idx) => {
                const slotFullKey = `${currentSelectedDateStr}/${time}`;
                const isPassed = isTimePassed(time);
                
                const isAlreadyReserved = currentSelectedSeatInfo.reservedTimes.includes(slotFullKey);
                const isMyReservation = currentSelectedSeatInfo.myReservedTimes.includes(slotFullKey);

                let isDisable = isPassed || (isAlreadyReserved && !isMyReservation);

                if (bookingStart) {
                  const startMin = timeToMinutes(bookingStart);
                  const currentSlotMin = timeToMinutes(time);
                  if (currentSlotMin <= startMin || currentSlotMin < startMin + 60) {
                    if (time !== bookingStart) isDisable = true;
                  }
                }

                let btnBg = '#fff'; let btnColor = '#1e293b'; let btnBorder = '1.5px solid #cbd5e1'; let labelText = '';

                if (isMyReservation) {
                  btnBg = '#e0f2fe'; btnColor = '#0369a1'; btnBorder = '1.5px solid #0ea5e9'; labelText = '[예약함]';
                } else if (isAlreadyReserved) {
                  btnBg = '#fee2e2'; btnColor = '#991b1b'; btnBorder = '1.5px solid #fca5a5'; labelText = '[사용중]';
                } else if (isPassed) {
                  btnBg = '#f1f5f9'; btnColor = '#94a3b8'; btnBorder = '1.5px solid #e2e8f0'; labelText = '[만료]';
                } else if (bookingStart === time) {
                  btnBg = '#0284c7'; btnColor = '#fff'; btnBorder = '1.5px solid #0369a1'; labelText = '[시작점]';
                }

                return (
                  <button
                    key={idx}
                    disabled={isDisable && bookingStart !== time}
                    onClick={() => handleTimeClick(time)}
                    style={{ padding: '8px 4px', fontSize: '11.5px', fontWeight: '700', cursor: (isDisable && bookingStart !== time) ? 'not-allowed' : 'pointer', backgroundColor: btnBg, color: btnColor, border: btnBorder, borderRadius: '6px' }}
                  >
                    {time} <span style={{ display: 'block', fontSize: '9px', fontWeight: 'normal' }}>{labelText || '[가능]'}</span>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => { setSelectedSeat(null); setBookingStart(null); }} style={{ padding: '6px 14px', background: '#64748b', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>창 닫기</button>
            </div>
          </div>
        </div>
      )}

      {/* 트랜잭션 알림 윈도우 프레임 모음 (Modals Area) */}
      {showAuthModal && ( <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 7000 }}><div style={{ background: '#fff', padding: '24px', borderRadius: '16px', maxWidth: '360px', width: '90%' }}><h5 style={{ margin: '0 0 10px 0', color: '#e11d48', fontWeight: 'bold' }}>🔒 로그인 권한 필요</h5><button onClick={() => { setShowAuthModal(false); onRedirectToLogin(); }} style={{ padding: '8px 20px', background: '#e11d48', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>확인 및 로그인</button></div></div> )}
      {showConfirmModal && ( <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 6000 }}><div style={{ background: '#fff', padding: '24px', borderRadius: '16px', maxWidth: '360px', width: '90%' }}><h5>🔔 예약을 확정하시겠습니까?</h5><p>{currentSelectedDateStr} / {selectedSeat?.id}번 / {bookingStart} ~ {pendingEndTime}</p><button onClick={() => setShowConfirmModal(false)} style={{ marginRight: '8px' }}>아니오</button><button onClick={confirmReservation}>예</button></div></div> )}
      {showCancelModal && ( <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 6000 }}><div style={{ background: '#fff', padding: '24px', borderRadius: '16px', maxWidth: '360px', width: '90%' }}><h5 style={{ color: '#dc2626' }}>💥 예약을 취소하시겠습니까?</h5><p>{targetCancelTime} 시점 예약 제거</p><button onClick={() => setShowCancelModal(false)} style={{ marginRight: '8px' }}>아니오</button><button onClick={confirmCancellation}>예</button></div></div> )}
    </div>
  );
}