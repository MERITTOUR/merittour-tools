"""회원용 '홈페이지 예약 방법 안내' 웹 페이지 조립 — 화면 캡처를 잘라 넣고(WebP, 파일 내장) 누를 곳을 표시한다.
한 페이지 안에 「휴대폰 화면」과 「PC 화면」 두 가지 안내가 들어가고, 보는 기기에 맞는 쪽이 자동으로 열린다."""
import base64, io, html, sys
from pathlib import Path
from PIL import Image

# 이 스크립트가 있는 폴더 기준으로 동작한다: guide.template.html · logo.svg · shots/ 가 같은 폴더에 있어야 한다.
# 사용: python3 build_guide.py <출력 index.html 경로>
#   예: python3 build_guide.py ../../../merittour.github.io/2027/booking/index.html   (손님 사이트 저장소의 /2027/booking/)
BASE = Path(__file__).resolve().parent
SHOTS = BASE / 'shots'
LOGO = (BASE / 'logo.svg').read_text(encoding='utf-8').strip()
if len(sys.argv) < 2:
    sys.exit('사용: python3 build_guide.py <출력 index.html 경로>   예) ../../../merittour.github.io/2027/booking/index.html')
OUT = Path(sys.argv[1]).resolve()

# ── 휴대폰·PC 양쪽에 똑같이 들어가는 안내 상자 ──
# CRED 의 「초기 비밀번호 · 변경하신 비밀번호」 줄 = 2026-10-08 Min 「비밀번호는 본인이 한번 수정했으면 수정한 그대로 입력하면 된다고 추가 안내 · 비밀번호 휴대폰 번호는 초기설정 비밀번호」(/2027/ 02 로그인 방법에도 같은 줄).
CRED = '''<div class="callout">
        <span class="co-tag">아이디 · 비밀번호 입력 방법</span>
        <dl class="cred">
          <dt>아이디</dt><dd>대문자 영문 성 + 휴대폰번호<br><code>HONG01012345678</code></dd>
          <dt>비밀번호</dt><dd>휴대폰번호<br><code>01012345678</code></dd>
        </dl>
        <p class="fine">위 예시는 성함이 홍길동, 휴대폰번호가 010-1234-5678인 경우입니다.<br>휴대폰번호는 처음 설정된 <b>초기 비밀번호</b>입니다. 이전에 비밀번호를 변경하신 적이 있으면 <b>변경하신 비밀번호</b>로 로그인하시면 됩니다.<br>로그인이 되지 않을 경우 아래 <b>비밀번호 찾기</b> 안내를 참고하시고, 그래도 안 되면 메리트투어로 문의 부탁드립니다.</p>
      </div>'''
# 숙소별 요금 · 인원 조건(2026-12-09 · Min 「booking 안내 페이지에도 같은 방식으로」 — /2027/ 숙소 카드 · /about/ · /reserve/ 의 요금 상자와 같은 내용).
#   종전 「1인실 추가요금」(야마나미 호텔 1인실 2,200엔 · 호텔 이름은 그대로 둔다) · 「나고야 포틴힐즈CC · 2명 예약」 두 상자를 이 한 상자로 합쳤다.
#   요금 · 조건이 바뀌면 /2027/ 카드 · /about/ .tour-price · /reserve/ RES·PRICE_INFO 와 같이 고친다.
def _pl(name, price, perk='', conds=()):
    h = f'<li><div class="pl-h"><b>{name}</b> <span class="pl-v">{price}</span></div>'
    if perk: h += f'<div class="pl-perk"><span class="pk">혜택</span>{perk}</div>'
    h += ''.join(f'<div class="pl-c">※ {c}</div>' for c in conds)
    return h + '</li>'
_ODD = '싱글룸이 없어 2인 1실(1동) 기준 · 부득이하게 1인이 단독 사용하면 <b>1박 4,400엔</b> 추가'
PRICES = ('<div class="callout plist">\n        <span class="co-tag">숙소별 요금 · 인원 조건</span>\n'
  '        <p class="pl-lead">인원과 객실을 정하실 때 함께 보시면 좋은 숙소별 요금과 조건입니다. 체재비는 숙박 · 식사 · 라운딩이 포함된 <b>1인 1박</b> 금액입니다.</p>\n'
  '        <p class="pl-g">구마모토</p><ul class="pl">'
  + _pl('아소 야마나미 호텔', '1박 체재비 <b>15,000엔</b>', conds=['아소 야마나미 호텔의 <b>1인실(싱글)</b>은 <b>1박당 2,200엔</b>의 추가요금이 발생합니다'])
  + _pl('아소 프레스티지', '1박 체재비 <b>18,000엔</b>', '일본 쇼츄 1병 서비스 · 라운딩 전기카트 무료', ['<b>8인 정원 기준</b>으로 예약 · 인원이 줄면 다른 숙소로 옮겨 드리며, 옮길 객실이 없으면 빈자리 1인당 1박 5,500엔 추가'])
  + _pl('소보 테라스', '1박 체재비 <b>15,000엔</b>', conds=['<b>4인 정원 기준</b>으로 예약 · 인원이 줄면 다른 숙소로 옮겨 드리며, 옮길 객실이 없으면 빈자리 1인당 1박 4,400엔 추가'])
  + _pl('히노키 스테이 · 돔스테이', '1박 체재비 <b>15,000엔</b>', conds=[_ODD])
  + _pl('간지호텔', '1박 체재비 <b>17,000엔</b>', conds=[_ODD])
  + _pl('시즈노야도 료칸', '1박 체재비 <span class="nw">본관 <b>17,000엔</b></span> · <span class="nw">별채(개인온천) <b>19,000엔</b></span>', conds=['본관과 별채는 예약을 따로 받습니다', _ODD])
  + _pl('아소 트라이얼 리조트', '<span class="nw">3박 4일 <b>1,350,000원부터</b></span> · <span class="nw">4박 5일 <b>1,430,000원부터</b></span>', conds=['항공 · 송영 · 숙박 · 골프 · 식사가 포함된 1인 금액 · 항공료가 확정되는 시점에 최종 금액 확정'])
  + _pl('구마모토 시내 호텔', '<span class="nw">3박 4일 <b>1,250,000원부터</b></span> · <span class="nw">4박 5일 <b>1,290,000원부터</b></span>', conds=['항공료가 확정되는 시점에 최종 금액 확정 · 석식은 투어 요금에 포함되지 않습니다'])
  + '</ul>\n        <p class="pl-g">나고야</p><ul class="pl">'
  + _pl('포틴힐즈CC 호텔 · 카라반', '1박 체재비 <b>15,000엔</b>', '4명 1팀 단위 예약은 추가 요금 없음',
        ['<b>2명</b> — 다른 2인 팀과 한 조로 라운딩하는 <b>조인 플레이가 원칙</b> · 혼합 카트가 원칙이며 2인 단독 카트를 원하시면 1인당 1일 2,200엔(부가세 포함) 추가(운영 상황에 따라 배정이 어려울 수 있음) · <b>2명은 패밀리룸(4인실)을 예약하실 수 없습니다. 트윈룸으로 예약하여 주시기 바랍니다.</b>',
         '<b>3명</b> — 패밀리룸(4인실) 이용 시 부족한 1명분 객실 요금 1박 2,200엔 · 카트 3명 탑승 시 부족한 1명분 1일 1,320엔(부가세 포함) 추가'])
  + '</ul>\n        <p class="pl-g">나가노 · 벳푸 · 이바라키 · 미야자키</p><ul class="pl">'
  + _pl('스가다이라 고원 온천호텔 · 맨션', '<span class="nw">7박 8일 <b>1,900,000원부터</b></span> · <span class="nw">14박 15일 <b>3,100,000원부터</b></span>')
  + _pl('아키바 리조트', '1박 체재비 <span class="nw">주중 <b>15,000엔</b></span> · <span class="nw">주말 <b>18,000엔</b></span>', '투숙객 전용 온천탕 무료', ['체재일 석식은 투어 요금에 포함되지 않습니다'])
  + _pl('무츠키 료칸', '<span class="nw">3박 4일 <b>1,590,000원부터</b></span> · <span class="nw">4박 5일 <b>1,790,000원부터</b></span>', '투숙객 전용 온천탕 무료', ['항공료가 확정되는 시점에 최종 금액 확정'])
  + _pl('시로사토CC 호텔', '1박 체재비 <b>16,000엔</b>', conds=['싱글룸이 없어 2인 1실 기준 · 단독 사용 시 1박당 2,200엔 추가', '9홀 추가 · 2인 플레이(2백 차지) 시 현지에서 추가 요금 발생'])
  + _pl('후쿠로다노타키CC 호텔', '1박 체재비 <b>16,000엔</b>', conds=['9홀 추가 · 2인 플레이(2백 차지) 시 현지에서 추가 요금 발생'])
  + _pl('미야자키 국제공항CC 호텔 · 시내 호텔', '1박 체재비 <b>17,000엔</b>', conds=['단독 사용 시 1박당 25,000원 추가 · 2인 플레이 시 주말·일본 공휴일에 한해 2백 차지'])
  + '</ul>\n        <p class="fine">송영비 · 포함 내역 · 사진은 <a href="/2027/">2027 시즌 예약 안내</a>의 각 숙소 카드에서 보실 수 있습니다.</p>\n      </div>')
# 「예약 내역을 확인합니다」 단계(휴대폰 13 · PC 12)와 거기 붙어 있던 「예약 이후」 상자(예약금 1인당 30만 원 · 입금으로 확정)는
# 2026-10-13 Min 「이 내용 빼줘」(그 단계 화면 캡처)로 통째로 뺐다 — 「입금 방법은 메리트투어에서 따로 안내드립니다」는 그보다 먼저 2026-10-08 Min 「빼도 됨」으로 뺐던 것.
# 다시 넣지 않는다(되살리려면 git 이력 · 캡처 16_detail.png 은 참고 카드(로고 → 홈)가 아직 쓴다 · p10_detail.png 은 지웠다).
ROOMS = ('<b>쓰실 객실에 맞게</b> 인원을 나누어 넣어 주십시오(넣는 숫자는 객실 수가 아니라 <b>인원 수</b>입니다). '
         '<b>2인실(트윈) 인원은 반드시 짝수</b>(2명 · 4명)로 넣어 주십시오. ')   # 예시는 2명 · 4명만(2026-10-08 Min 「6명 이런 거는 지워 · 6명 이상되는 사람은 잘 없으니까」)
# 「객실 수가 아니라 인원 수」 · 「모든 룸타입을 합한」 · 「∨ 표시 → 날짜별」은 2026-10-13 Min(1차 예약 때 자주 있었던 실수 — 아래 CHECK 절과 한 몸).
DATES_HINT = '숫자 옆의 <b>∨ 표시</b>를 누르면 체류 기간의 <b>날짜별</b> 남은 객실이 보입니다(아래 <b>꼭 확인하실 점</b> 참고). '


def cal_desc(n):
    """달력 단계 설명 — 날짜 아래 숫자 = 모든 룸타입 합계(2026-10-13 Min 「캘린더 달력 날짜의 숫자는 모든 룸타입의 합계이고 아래 요금 구분에는 각각 방타입에 맞는 잔여객실이 나옴」)"""
    # 2026-12-07 · 엠클릭 화면이 체류 기간 전체 기준으로 바뀌었다(Min 「없는 객실은 없다고 나오고 있는 객실만 있다고 나옴 · 모든 일정에 맞춰서 · 수요일 하루 막혀 있으면 마감 표기」)
    return (f'날짜 아래의 숫자(예: <b>{n}</b>)는 그날 출발하시면 <b>체류 기간 내내</b> 이용하실 수 있는 남은 객실 수입니다(모든 룸타입 합계 · 룸타입별로는 그 아래 요금구분에 나옵니다). '
            '<b>「마감」</b>으로 표시된 날짜는 예약하실 수 없습니다. 숫자가 표시된 날짜 중에서 출발하실 날을 누릅니다.<br><span class="eg">예시 · 3월 10일</span>')
HOME_TITLE = '홈 화면으로 돌아가려면 왼쪽 위 ‘MERITTOUR’ 로고를 누릅니다'
HOME_DESC = ('예약을 마치신 뒤나 다른 화면을 보시다가 <b>홈 화면(첫 화면)</b>으로 돌아가실 때는, '
             '화면 <b>왼쪽 위의 MERITTOUR 로고</b>를 누르시면 됩니다.')
LOGIN_LEAD = '예약은 <b>회원 전용</b>입니다. 먼저 로그인해 주십시오. <b>회원가입 없이</b> 아래 방법으로 바로 로그인하실 수 있습니다.'
DATE_LEAD = '검색하기를 누르면 상품 화면이 나옵니다. <b>달력</b>에서 출발일을 고르고, 그 아래 <b>요금구분</b>에서 인원 수를 정합니다.'
FINISH_LEAD = '마지막으로 예약자 정보를 확인하고 약관에 동의하시면 예약이 접수됩니다.'
# (이력) PC 안내에서 휴대폰 캡처를 쓰는 단계에 「휴대폰 화면 예시입니다. PC에서도 같은 순서로 진행됩니다.」 캡션을 달았었다 — 2026-10-08 Min 「어차피 똑같은 화면이니 지워줘」로 뺐다. 다시 달지 않는다.

# 단계 정의: img, crop(원본 좌표), hl=[(x0,y0,x1,y1,라벨[,'r'])](원본 좌표), title, desc(HTML), extra(HTML)
#   tip='이름' → 번호 없는 카드(순서에 들어가지 않는 안내 · 요소 id = {모드}-tip-{이름} · 라벨은 tipno, 기본 '참고')
#   check=True → 「꼭 확인하실 점」 카드 꼴(빨간 라벨 · 실선 테두리 · CSS .step.check)
#   cap='…'   → 화면 아래 작은 설명(지금은 쓰는 단계 없음) / phone=True → PC 안내 안에서 휴대폰 캡처를 쓰는 단계(좁게 · 설명 옆에 표시 · 캡션은 달지 않는다)

# ══ 예약 전에 꼭 확인하실 점 ══ (2026-10-13 · Min 「1차 예약하면서 많이 하시는 실수」 — 번호 없는 「확인 1 · 2」 카드. 더 보내 주시면 같은 꼴로 이어 붙인다)
#   캡처 17_fare_dates.png(휴대폰 477×826) · p11_fare_dates.png(PC 1325×914) = 2026-10-13 실제 화면(8월 11일 출발 7박 · 트윈 날짜별 잔여 펼침 · 실명·연락처 없음).
#   「선택 0 / 16명」은 「0 / 4명」으로 보정했다(2026-10-13 Min 「보통은 4명까지 예약 가능 · 16을 4명으로」 · patch/patch_pax4.py · 12_fare_real.png 의 「4 / 16명」도 「4 / 4명」으로).
#   (이력 · 2026-12-07 뺌) 「안 되는 예」 카드(확인 1 바로 아래 · tip='rooms-ng' · 라벨 「안 되는 예」) = 18_fare_ng.png(휴대폰 469×817) · p12_fare_ng.png(PC 911×830) = 2026-10-13 실제 화면
#   (간지호텔 트윈 · 4월 29일(목) 출발 7박 · 달력 29일 「2실」·요금구분 잔여 「2실」인데 날짜별로는 5월 2일(일)~5일(수) 「마감」 → 트윈 예약 불가 · 실명·연락처 없음 · Min 이 파일로 다시 보낸 것).
#   처음 보낸 4월 11일 캡처(달력 4실 · 수요일 마감)는 파일로 못 받아 쓰지 않았다. ROOMS_WARN 도 이 예(2실 · 하루라도 마감)로 고쳤다.
# 리드의 「헷갈리기 쉬웠던 부분」 = 2026-10-13 Min 「많이 나왔던 실수가 괜찮은가요?」 → 「헷갈리기 쉬웠던 부분으로 바꿔줘」(종전 「자주 있었던 실수」 — 회원 탓으로 읽히지 않게). /2027/ 팝업 링크 괄호도 같은 말.
# 리드의 순서 문장(2026-10-13 · Min 「잔여 객실을 확인하고 인원 수를 + - 하는 거라고 그 내용도 포함해줘」) — 출발일 → 요금구분에서 남은 객실(잔여) 확인 → − + 로 인원 수. 확인 2 설명 첫 문장도 같은 순서.
CHECK_LEAD = ('<b>1차 우선예약 때 헷갈리기 쉬웠던 부분</b>입니다. 출발일을 고르신 뒤에는 <b>요금구분에서 남은 객실(잔여)을 먼저 확인</b>하시고, '
              '그다음 <b>− + 로 인원 수</b>를 넣으시면 됩니다. 아래 두 가지를 꼭 확인해 주십시오.')
ROOMS_TITLE = '체류하시는 날짜 모두에 객실이 남아 있어야 예약이 됩니다'
# 2026-12-07 · 엠클릭 화면이 체류 기간 전체 기준으로 바뀌었다(Min 「이쪽 내용 좀 바뀌었어 · 없는 객실은 없다고 나오고 있는 객실만 있다고 나옴 · 모든 일정에 맞춰서 ·
#   예를 들어 4박 일~목 때문에 수~수 수요일 하루 막혀 있으면 마감 표기」). 잔여 = 체류 중 가장 적게 남은 날 · 하루라도 0 이면 그 룸타입 「마감」 · 모든 룸타입이 마감이면 달력도 「마감」.
#   그래서 옛 「달력에 숫자가 있어도 마감일 수 있습니다」(ROOMS_WARN) 상자와 「안 되는 예」 카드(18_fare_ng · p12_fare_ng · 간지호텔 4/29)는 뺐다 — 지금 화면과 반대 말이 된다.
#   확인 1 캡처 = p15_fare_fullstay.png(PC 1730×912 · 2026-12-07 Min 이 보낸 실제 화면 · 6월 30일(수) 출발 7박 · 야마나미 호텔 · 트윈 마감 · 싱글 4실(날짜별 4·10·10·10·4·4·4) ·
#   달력 2·9·23일 마감 · 실명·연락처 없음 · 「선택 0 / 8명」은 p11 의 「4명」을 같은 자리에 붙여 「0 / 4명」으로 — 다른 캡처와 같게). 휴대폰 안내도 같은 PC 캡처를 쓴다(휴대폰 캡처를 받으면 바꾼다).
ROOMS_DESC = ('달력 날짜 아래의 숫자(①)는 그날 출발하시면 <b>체류 기간 내내</b> 이용하실 수 있는 남은 객실 수입니다(모든 룸타입 합계). '
              '요금구분의 잔여도 체류 기간 중 <b>가장 적게 남은 날</b>을 기준으로 룸타입별로 나오며, 체류 중 하루라도 객실이 없는 룸타입은 <b>「마감」</b>(②)으로 표시됩니다. '
              '<b>숫자가 보이는 룸타입</b>(③)만 예약하실 수 있고, 숫자 옆의 <b>∨ 표시</b>를 누르면 날짜별 남은 객실(④)이 펼쳐집니다. '
              '모든 룸타입이 마감인 출발일은 달력에도 <b>「마감」</b>으로 표시되니 다른 출발일을 골라 주십시오.'
              '<br><span class="eg">예시 · 6월 30일(수) 출발 7박 8일 · 야마나미 호텔 — 체류 중 트윈이 다 찬 날이 있어 트윈은 「마감」, 싱글은 날짜별로 가장 적게 남은 4실로 나옵니다</span>')
FULL_CROP = (385, 90, 1190, 875)
FULL_HL = [(731, 463, 841, 512, '1'), (958, 644, 1036, 684, '2'), (958, 724, 1036, 762, '3'), (392, 790, 1184, 868, '4')]
PAX_TITLE = '− + 로 넣는 숫자는 객실 수가 아니라 인원 수입니다'
PAX_DESC = ('요금구분에서 남은 객실(잔여)을 확인하신 뒤, <b>− +</b> 버튼(①)으로 <b>예약하시는 인원 수</b>를 정합니다. 객실 수를 넣는 칸이 아닙니다. '
            '트윈 1실에 2명이면 <b>2</b>, 트윈 2실에 4명이면 <b>4</b>로 맞춰 주십시오(2인실(트윈) 인원은 반드시 짝수). '
            '위의 ‘선택 0 / 4명’(②)에서 앞 숫자가 지금 고르신 인원 수, 뒤 숫자가 회원권으로 예약하실 수 있는 인원입니다.'
            '<br><span class="eg">예시 · 2명이 트윈 1실 → 2 · 4명이 트윈 2실 → 4</span>')
M_CHECK_CROP, P_CHECK_CROP = (0, 96, 477, 732), (95, 128, 915, 885)
S_CHECK = {
    'm': dict(id='s-check', flow='꼭 확인하실 점', title='예약 전에 꼭 확인하실 점', lead=CHECK_LEAD,
              steps=[
                  dict(tip='rooms', tipno='확인 1', check=True, img='p15_fare_fullstay.png', crop=FULL_CROP,
                       hl=FULL_HL, title=ROOMS_TITLE, desc=ROOMS_DESC),
                  dict(tip='pax', tipno='확인 2', check=True, img='17_fare_dates.png', crop=M_CHECK_CROP,
                       hl=[(60, 388, 166, 430, '1'), (84, 288, 166, 314, '2')],
                       title=PAX_TITLE, desc=PAX_DESC),
              ]),
    'p': dict(id='s-check', flow='꼭 확인하실 점', title='예약 전에 꼭 확인하실 점', lead=CHECK_LEAD,
              steps=[
                  dict(tip='rooms', tipno='확인 1', check=True, img='p15_fare_fullstay.png', crop=FULL_CROP,
                       hl=FULL_HL, title=ROOMS_TITLE, desc=ROOMS_DESC),
                  dict(tip='pax', tipno='확인 2', check=True, img='p11_fare_dates.png', crop=P_CHECK_CROP,
                       hl=[(790, 650, 897, 692, '1'), (172, 556, 254, 586, '2')],
                       title=PAX_TITLE, desc=PAX_DESC),
              ]),
}

# ══ 휴대폰 화면 ══
# ── 로그인이 안 될 때 — 비밀번호 찾기(2026-10-13 · Min 「로그인 안될 때 비밀번호 찾기로 비밀번호를 수정할 수 있는 것도 안내 추가하고 싶음」)
#   로그인 단계 바로 아래 참고 카드 2장. PC 캡처 2장(p13 로그인 화면 · p14 비밀번호 찾기 화면 · 2026-10-13 실제 화면 · 입력 값 없음)을 폼 부분만 잘라
#   휴대폰·PC 안내에 같이 쓴다(폼이 세로라 폰에서도 그대로 읽힌다 — 휴대폰 캡처를 받으면 바꾼다). 확인을 누른 뒤 화면(새 비밀번호 설정)은 캡처가 없어 「다시 설정하실 수 있습니다」로만 적었다.
PWFIND = [
    dict(tip='pwfind', tipno='로그인이 안 될 때', img='p13_pwfind.png', crop=(500, 225, 940, 630), hl=[(716, 586, 812, 616, '1')],
         title='로그인이 안 되시면 ‘비밀번호 찾기’를 누릅니다',
         desc='비밀번호가 기억나지 않거나 로그인이 되지 않으면, 로그인 버튼 아래의 <b>비밀번호 찾기</b>(①)를 누릅니다. 아이디(대문자 영문 성 + 휴대폰번호)는 그대로 쓰시면 됩니다.'),
    dict(tip='pwfind2', tipno='비밀번호 찾기', img='p14_pwfind2.png', crop=(378, 228, 818, 662),
         hl=[(596, 346, 780, 396, '1'), (414, 420, 781, 581, '2'), (416, 582, 779, 645, '3')],
         title='아이디 · 이름 · 휴대번호를 넣고 ‘확인’을 누르면 비밀번호를 다시 설정하실 수 있습니다',
         desc='<b>비밀번호 찾기</b> 탭(①)에서 아이디, 등록하신 성함, 메리트투어에 등록된 휴대폰번호(숫자만)를 넣고(②) <b>확인</b>(③)을 누릅니다. '
              '새 비밀번호를 설정하신 뒤 그 비밀번호로 다시 로그인하시면 됩니다. 그래도 로그인이 되지 않으면 메리트투어로 문의해 주십시오.'),
]

MOBILE = [
    dict(id='s-login', flow='로그인하기', title='로그인하기', lead=LOGIN_LEAD,
         steps=[
             dict(img='01_main.png', crop=(0, 0, 491, 300), hl=[(438, 6, 482, 46, '여기', 'r')],
                  title='오른쪽 위 메뉴 버튼(줄 3개)을 누릅니다',
                  desc='메리트투어 홈페이지 <b>www.merittour.co.kr</b>에 접속한 뒤, 화면 오른쪽 위의 <b>줄 3개 버튼</b>을 누릅니다.'),
             dict(img='02_menu.png', crop=(0, 0, 490, 330), hl=[(14, 69, 477, 122, '여기')],
                  title='‘로그인을 해주세요’를 누릅니다',
                  desc='메뉴가 열리면 맨 위의 <b>로그인을 해주세요</b>를 누릅니다.'),
             dict(img='03_login.png', crop=(0, 170, 493, 450),
                  hl=[(44, 235, 448, 284, '1'), (44, 288, 448, 337, '2'), (44, 347, 448, 399, '3')],
                  title='아이디와 비밀번호를 넣고 ‘로그인’을 누릅니다',
                  desc='① 아이디 → ② 비밀번호 → ③ <b>로그인</b> 순서로 진행합니다.', extra=CRED),
             *PWFIND,
         ]),
    dict(id='s-search', flow='출발지 · 호텔 · 기간 · 출발월 고르기', title='출발지 · 호텔 · 기간 · 출발월 고르기',
         lead='로그인하신 뒤 첫 화면 가운데의 검색 상자에서 <b>출발지 → 호텔 → 여행기간 → 출발월</b> 순서로 고릅니다.',
         steps=[
             dict(img='04_departure.png', crop=(0, 215, 492, 560), hl=[(41, 391, 453, 485, '여기')],
                  title='출발지를 고릅니다',
                  desc='검색 상자의 맨 위 칸 <b>출발지</b>를 누르면 선택 창이 나옵니다. <b>김해출발</b> 또는 <b>인천출발</b> 중에서 고릅니다.'),
             dict(img='05_hotel.png', crop=(0, 30, 492, 795), hl=[(39, 387, 451, 456, '여기')],
                  title='호텔을 고릅니다',
                  desc='가시려는 <b>호텔</b>을 누릅니다. 목록이 길면 아래로 내려 보실 수 있습니다.<br><span class="eg">예시 · 아소 야마나미 호텔</span>'),
             dict(img='06_duration.png', crop=(0, 290, 491, 585), hl=[(59, 448, 242, 492, '여기')],
                  title='여행기간을 고릅니다',
                  desc='머무실 <b>기간</b>을 누릅니다.<br><span class="eg">예시 · 8일(7박 8일)</span>'),
             dict(img='07_month.png', crop=(0, 265, 490, 705), hl=[(59, 371, 242, 415, '여기')],
                  title='출발월을 고릅니다',
                  desc='출발하실 <b>달</b>을 누릅니다.<br><span class="eg">예시 · 2027년 3월</span>'),
             dict(img='08_confirm.png', crop=(0, 140, 490, 690),
                  hl=[(36, 396, 454, 520, '1'), (36, 581, 456, 649, '2')],
                  title='고르신 내용을 확인하고 ‘검색하기’를 누릅니다',
                  desc='① 출발지 · 호텔 · 기간 · 출발월이 맞는지 확인하고 ② <b>검색하기</b>를 누릅니다.'),
         ]),
    dict(id='s-date', flow='출발일 · 인원 수 정하기', title='출발일 · 인원 수 정하기', lead=DATE_LEAD,
         steps=[
             dict(img='12_fare_real.png', crop=(0, 112, 393, 385), hl=[(166, 169, 229, 281, '여기')],
                  title='달력에서 출발일을 누릅니다',
                  desc=cal_desc('85실')),
             dict(img='12_fare_real.png', crop=(0, 400, 393, 830),
                  hl=[(60, 514, 166, 554, '1', 'r'), (60, 636, 166, 676, '2', 'r'), (67, 762, 387, 819, '3')],
                  title='인원 수를 정하고 ‘예약하기’를 누릅니다',
                  desc='<b>요금구분</b>에서 객실 종류마다 <b>− +</b> 버튼을 눌러 <b>인원 수</b>를 정합니다(①②). ' + ROOMS +
                       '오른쪽의 숫자(예: <b>67실</b>)는 체류 기간 내내 이용하실 수 있는 남은 객실 수입니다(「마감」은 예약 불가). ' + DATES_HINT + '인원을 정하신 뒤 맨 아래 ③ <b>예약하기</b>를 누릅니다.'
                       '<br><span class="eg">예시 · 4명 = 2인실(트윈) 2명 + 1인실(싱글) 2명</span>',
                  extra=PRICES),
         ]),
    S_CHECK['m'],
    dict(id='s-finish', flow='약관 동의 후 예약 마치기', title='약관 동의 후 예약 마치기', lead=FINISH_LEAD,
         steps=[
             dict(img='14_form_checked.png', crop=(0, 262, 391, 730),
                  hl=[(12, 511, 130, 542, '1'), (14, 644, 382, 718, '2')],
                  title='‘전체 약관동의’를 누르고 ‘예약하기’를 누릅니다',
                  desc='예약자 정보(이름 · 이메일 · 휴대폰)를 확인합니다. ① <b>전체 약관동의</b>를 눌러 체크한 뒤 ② <b>예약하기</b>를 누릅니다.'),
             dict(img='15_done.png', crop=(0, 236, 399, 575), hl=[],
                  title='‘예약이 완료되었습니다’ 화면이 나오면 예약 완료입니다',
                  desc='이 화면이 나오면 예약이 접수된 것입니다. <b>예약번호</b>가 함께 표시됩니다.'),
             dict(tip='home', img='16_detail.png', crop=(2, 0, 401, 215), hl=[(12, 9, 183, 47, '여기', 'r')],
                  title=HOME_TITLE, desc=HOME_DESC),
         ]),
]

# ══ PC 화면 ══ (호텔 선택 창 · 선택 확인 창은 PC 캡처가 없어 휴대폰 캡처를 쓴다 — phone=True · 캡션 없이)
PC = [
    dict(id='s-login', flow='로그인하기', title='로그인하기', lead=LOGIN_LEAD,
         steps=[
             dict(img='p01_main.png', crop=(330, 0, 1575, 160), hl=[(1278, 18, 1328, 84, '여기', 'r')],
                  title='오른쪽 위의 ‘로그인’을 누릅니다',
                  desc='메리트투어 홈페이지 <b>www.merittour.co.kr</b>에 접속한 뒤, 화면 오른쪽 위의 <b>로그인</b>(자물쇠 그림)을 누릅니다.'),
             dict(img='p02_login.png', crop=(560, 240, 1340, 645),
                  hl=[(750, 441, 1150, 491, '1'), (750, 499, 1150, 549, '2'), (750, 563, 1150, 620, '3')],
                  title='아이디와 비밀번호를 넣고 ‘로그인’을 누릅니다',
                  desc='① 아이디 → ② 비밀번호 → ③ <b>로그인</b> 순서로 진행합니다.', extra=CRED),
             *PWFIND,
         ]),
    dict(id='s-search', flow='출발지 · 호텔 · 기간 · 출발월 고르기', title='출발지 · 호텔 · 기간 · 출발월 고르기',
         lead='로그인하신 뒤 첫 화면의 검색 상자에서 <b>출발지 → 호텔 → 여행기간 → 출발월</b> 순서로 고릅니다.',
         steps=[
             dict(img='p03_departure.png', crop=(350, 225, 1300, 780), hl=[(650, 430, 1252, 525, '여기')],
                  title='출발지를 고릅니다',
                  desc='검색 상자의 맨 위 칸 <b>출발지</b>를 누르면 선택 창이 나옵니다. <b>김해출발</b> 또는 <b>인천출발</b> 중에서 고릅니다.'),
             dict(img='05_hotel.png', crop=(0, 30, 492, 795), hl=[(39, 387, 451, 456, '여기')], phone=True,
                  title='호텔을 고릅니다',
                  desc='가시려는 <b>호텔</b>을 누릅니다. 목록이 길면 아래로 내려 보실 수 있습니다.<br><span class="eg">예시 · 아소 야마나미 호텔</span>'),
             dict(img='p05_duration.png', crop=(353, 245, 1303, 790), hl=[(958, 452, 1076, 494, '여기')],
                  title='여행기간을 고릅니다',
                  desc='머무실 <b>기간</b>을 누릅니다.<br><span class="eg">예시 · 8일(7박 8일)</span>'),
             dict(img='p06_month.png', crop=(350, 240, 1300, 780), hl=[(700, 446, 818, 488, '여기')],
                  title='출발월을 고릅니다',
                  desc='출발하실 <b>달</b>을 누릅니다.<br><span class="eg">예시 · 2027년 3월</span>'),
             dict(img='08_confirm.png', crop=(0, 140, 490, 690), phone=True,
                  hl=[(36, 396, 454, 520, '1'), (36, 581, 456, 649, '2')],
                  title='고르신 내용을 확인하고 ‘검색하기’를 누릅니다',
                  desc='① 출발지 · 호텔 · 기간 · 출발월이 맞는지 확인하고 ② <b>검색하기</b>를 누릅니다.'),
         ]),
    dict(id='s-date', flow='출발일 · 인원 수 정하기', title='출발일 · 인원 수 정하기', lead=DATE_LEAD,
         steps=[
             dict(img='p07_calendar_fare.png', crop=(340, 130, 1250, 600), hl=[(734, 341, 857, 396, '여기')],
                  title='달력에서 출발일을 누릅니다',
                  desc=cal_desc('82실')),
             dict(img='p07_calendar_fare.png', crop=(340, 0, 1560, 900),
                  hl=[(1110, 736, 1230, 786, '1'), (1110, 824, 1230, 874, '2'), (1264, 8, 1550, 78, '3', 'r')],
                  title='인원 수를 정하고 ‘예약하기’를 누릅니다',
                  desc='달력 아래 <b>요금구분</b>에서 객실 종류마다 <b>− +</b> 버튼을 눌러 <b>인원 수</b>를 정합니다(①②). ' + ROOMS +
                       '‘잔여’ 칸의 숫자(예: <b>66실</b>)는 체류 기간 내내 이용하실 수 있는 남은 객실 수입니다(「마감」은 예약 불가). ' + DATES_HINT + '인원을 정하신 뒤 화면 <b>오른쪽 위</b>의 ③ <b>예약하기</b>를 누릅니다.'
                       '<br><span class="eg">예시 · 4명 = 2인실(트윈) 4명</span>',
                  extra=PRICES),
         ]),
    S_CHECK['p'],
    dict(id='s-finish', flow='약관 동의 후 예약 마치기', title='약관 동의 후 예약 마치기', lead=FINISH_LEAD,
         steps=[
             dict(img='p08_form.png', crop=(340, 430, 1565, 875),
                  hl=[(360, 622, 504, 655, '1'), (728, 785, 1176, 855, '2')],
                  title='‘전체 약관동의’를 누르고 ‘예약하기’를 누릅니다',
                  desc='예약자 정보(이름 · 이메일 · 휴대폰)를 확인합니다. ① <b>전체 약관동의</b>를 눌러 체크한 뒤 ② <b>예약하기</b>를 누릅니다.'),
             dict(img='p09_done.png', crop=(560, 500, 1340, 905), hl=[],
                  title='‘예약이 완료되었습니다’ 화면이 나오면 예약 완료입니다',
                  desc='이 화면이 나오면 예약이 접수된 것입니다. <b>예약번호</b>가 함께 표시됩니다.'),
             dict(tip='home', img='p09_done.png', crop=(330, 0, 1575, 165), hl=[(342, 25, 597, 75, '여기', 'r')],
                  title=HOME_TITLE, desc=HOME_DESC),
         ]),
]

# (모드 코드, 화면 이름, 단계 목록) — 모드 코드는 요소 id 앞머리(m-… / p-…)와 CSS 클래스(only-m / only-p)에 쓰인다
GUIDES = [('m', '휴대폰 화면', MOBILE), ('p', 'PC 화면', PC)]
assert [s['id'] for s in MOBILE] == [s['id'] for s in PC], '두 안내의 큰 순서(섹션)는 같아야 한다'

_cache = {}


def shot_html(st, label, mode):
    """캡처를 잘라 WebP로 내장하고, 누를 곳(hl)을 % 좌표로 올린다. 반환: (figure HTML, 이미지 바이트 수)"""
    key = (st['img'], st['crop'])
    if key not in _cache:
        im = Image.open(SHOTS / st['img']).convert('RGB')
        x0, y0, x1, y1 = st['crop']
        crop = im.crop((x0, y0, min(x1, im.width), min(y1, im.height)))
        buf = io.BytesIO(); crop.save(buf, 'WEBP', quality=88 if crop.width < 600 else 84, method=6)
        _cache[key] = (crop.size, buf.getvalue())
    (W, H), data = _cache[key]
    x0, y0 = st['crop'][:2]; x1, y1 = x0 + W, y0 + H
    uri = 'data:image/webp;base64,' + base64.b64encode(data).decode()
    marks = ''
    for h in st['hl']:
        hx0, hy0, hx1, hy1, lab = h[:5]
        side = ' r' if len(h) > 5 else ''
        assert x0 <= hx0 < hx1 <= x1 and y0 <= hy0 < hy1 <= y1, ('highlight outside crop', st['img'], h, st['crop'])
        style = f'left:{(hx0 - x0) / W * 100:.2f}%;top:{(hy0 - y0) / H * 100:.2f}%;width:{(hx1 - hx0) / W * 100:.2f}%;height:{(hy1 - hy0) / H * 100:.2f}%'
        marks += f'<span class="hl{side}" style="{style}"><i>{html.escape(lab)}</i></span>'
    alt = html.escape(f'{label} 화면: ' + st['title'])
    wide = mode == 'p' and not st.get('phone')          # PC 캡처: 원래 크기까지만 키우고, 크게 보기는 원본 폭으로
    fig_attr = f' class="shot wide" style="max-width:{W}px"' if wide else ' class="shot"'
    zoom = f' data-zoom="{W}"' if wide else ''
    cap = f'<figcaption>{st["cap"]}</figcaption>' if st.get('cap') else ''
    return (f'<figure{fig_attr}><button type="button" class="shot-frame"{zoom} aria-label="{alt} 크게 보기">'
            f'<img src="{uri}" width="{W}" height="{H}" alt="{alt}">{marks}</button>{cap}</figure>'), len(data)


flows, modes, total, counts = [], [], 0, {}
for mode, mode_name, sections in GUIDES:
    flow, parts, n = [], [], 0
    for si, sec in enumerate(sections, 1):
        flow.append(f'<li><a href="#{mode}-{sec["id"]}"><span class="n">{si}</span>{sec["flow"]}</a></li>')
        out = [f'  <section id="{mode}-{sec["id"]}">',
               f'    <div class="kicker"><span class="no">{si:02d}</span><h2>{sec["title"]}</h2></div>',
               f'    <p class="sec-lead">{sec["lead"]}</p>']
        for st in sec['steps']:
            tip = st.get('tip')
            if not tip: n += 1
            tipno = st.get('tipno', '참고')
            fig, size = shot_html(st, tipno if tip else f'{n}단계', mode); total += size
            cls = 'step' + (' tip' if tip else '') + (' check' if st.get('check') else '') + (' phone' if st.get('phone') else '')
            sid = f' id="{mode}-tip-{tip}"' if tip else f' id="{mode}-step-{n}"'
            no = f'<span class="step-no">{tipno}</span>' if tip else f'<span class="step-no">{n}</span>'
            out.append(f'''    <article class="{cls}"{sid}>
      <div class="step-head">{no}<h3>{st["title"]}</h3></div>
      <p class="step-desc">{st["desc"]}</p>
      {fig}
      {st.get("extra", "")}
    </article>''')
        out.append('  </section>\n')
        parts.append('\n'.join(out))
    counts[mode] = n
    flows.append(f'<ol class="only-{mode}">\n        ' + '\n        '.join(flow) + '\n      </ol>')
    modes.append(f'<div class="mode mode-{mode} only-{mode}" data-mode="{mode}" aria-label="{mode_name} 안내">\n'
                 + '\n'.join(parts) + '</div>\n')

tpl = (BASE / 'guide.template.html').read_text(encoding='utf-8')
assert tpl.count('<!--LOGO-->') == 2 and tpl.count('<!--SECTIONS-->') == 1 and tpl.count('<!--FLOW-->') == 1
page = (tpl.replace('<!--LOGO-->', LOGO).replace('<!--FLOW-->', '\n      '.join(flows))
        .replace('<!--SECTIONS-->', '\n'.join(modes)).replace('<!--CONTACT_NO-->', f'{len(MOBILE) + 1:02d}'))
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(page, encoding='utf-8')
print('steps', counts, '(+참고 1개씩) | sections', len(MOBILE), '| images', total // 1024, 'KB | html', len(page.encode()) // 1024, 'KB →', OUT)
