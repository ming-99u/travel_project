import type { Metadata } from "next";
import LegalPage, { LEGAL_CONTACT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "트래블모아가 수집하는 개인정보 항목과 이용 목적, 보유 기간, 제3자 제공, 이용자 권리를 안내합니다.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="개인정보처리방침"
      intro="트래블모아(travel.mmiinngg.com)는 이용자의 개인정보를 소중히 다루며, 아래와 같이 수집·이용·보관합니다."
    >
      <section>
        <h2>1. 운영자 및 문의처</h2>
        <p>
          이 서비스는 트래블모아가 운영합니다. 개인정보와 관련한 문의, 열람·삭제 요청은{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a> 으로 보내 주세요.
        </p>
      </section>

      <section>
        <h2>2. 수집하는 개인정보</h2>
        <ul>
          <li>
            <strong>Google 로그인 정보</strong>: Google 계정으로 로그인할 때 이메일 주소, 이름, 프로필 사진을
            받습니다. 비밀번호는 받지 않습니다.
          </li>
          <li>
            <strong>이용자가 직접 만든 콘텐츠</strong>: 여행 계획·일정, 지출 내역, 예약 정보, 여행 블로그 글과
            사진 등 이용자가 서비스에 입력·업로드한 내용.
          </li>
          <li>
            <strong>공동 편집 초대 정보</strong>: 여행 소유자가 동행을 초대할 때 입력한 Google 계정 이메일과
            초대·수락·회수 상태. 초대받은 사람 본인 확인과 편집 권한 부여에만 씁니다.
          </li>
          <li>
            <strong>쿠키와 세션 정보</strong>: 로그인 상태를 유지하기 위한 세션 쿠키를 사용합니다.
          </li>
          <li>
            <strong>서비스 이용 과정에서 자동으로 생성되는 정보</strong>: 접속 기록(IP 주소, 브라우저 정보 등)이
            호스팅 과정에서 남을 수 있습니다.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. 이용 목적</h2>
        <ul>
          <li>회원 식별과 로그인, 내 여행·지출·예약·블로그 관리 기능 제공</li>
          <li>이용자가 공개로 설정한 여행·블로그 글의 공개와 공유 링크 제공, 공동 편집 초대와 권한 관리</li>
          <li>서비스 운영·보안·오류 대응과 문의 응대</li>
        </ul>
        <p>수집한 개인정보를 위 목적 외의 용도로 이용하지 않습니다.</p>
      </section>

      <section>
        <h2>4. 보유 기간과 삭제</h2>
        <p>
          개인정보는 서비스를 이용하는 동안 보관하며, 이용자가 계정이나 콘텐츠의 삭제를 요청하면 지체 없이
          삭제합니다. 삭제 요청은 문의 이메일({LEGAL_CONTACT_EMAIL})로 보내 주세요. 다만 법령에서 일정 기간
          보관을 요구하는 정보는 해당 기간 동안만 보관한 뒤 삭제합니다.
        </p>
      </section>

      <section>
        <h2>5. 제3자 제공과 처리 위탁</h2>
        <p>서비스 운영을 위해 아래 사업자의 서비스를 이용하며, 그 과정에서 필요한 범위의 정보가 처리됩니다.</p>
        <ul>
          <li>
            <strong>Google</strong>: Google 계정 로그인(인증) 처리에 이용합니다.
          </li>
          <li>
            <strong>Cloudflare</strong>: 웹사이트 호스팅과 데이터베이스·파일 저장에 이용합니다.
          </li>
          <li>
            <strong>Google AdSense</strong>: 광고가 활성화되는 경우 광고 제공을 위해 쿠키가 사용될 수 있으며,
            이는 Google의 정책에 따릅니다.
          </li>
          <li>
            <strong>세시간전 제휴 링크</strong>: 관리자가 공개한 여행 페이지에는 세시간전 제휴 링크가 붙을 수
            있습니다. 링크를 클릭하면 세시간전 사이트로 이동하며, 그 이후의 정보 처리는 해당 사이트의
            개인정보처리방침을 따릅니다. 제휴 링크를 통해 예약이 이뤄지면 운영자가 수수료를 받을 수 있습니다.
            운영자 제휴 링크는 일반 이용자의 여행 블로그에는 붙이지 않습니다.
          </li>
        </ul>
        <p>위 경우를 제외하고 이용자의 개인정보를 제3자에게 제공하지 않습니다.</p>
      </section>

      <section>
        <h2>6. 쿠키</h2>
        <p>
          로그인 유지 등 서비스 제공에 필요한 쿠키를 사용합니다. 광고가 활성화되는 경우 Google AdSense 등
          광고 사업자가 광고 제공을 위한 쿠키를 사용할 수 있습니다. 브라우저 설정에서 쿠키 저장을 거부할 수
          있으나, 그 경우 로그인이 필요한 기능을 이용할 수 없을 수 있습니다.
        </p>
      </section>

      <section>
        <h2>7. 이용자의 권리</h2>
        <p>
          이용자는 언제든지 자신의 개인정보에 대해 열람, 정정, 삭제, 처리 정지를 요청할 수 있습니다. 요청은
          문의 이메일({LEGAL_CONTACT_EMAIL})로 보내 주시면 확인 후 처리합니다. 자신이 만든 여행·블로그
          콘텐츠는 서비스 안에서 직접 수정·삭제하거나 공개 범위를 바꿀 수도 있습니다.
        </p>
      </section>

      <section>
        <h2>8. 방침의 변경</h2>
        <p>
          이 방침이 바뀌면 변경 내용과 시행일을 이 페이지에 게시합니다. 중요한 변경은 시행 전에 미리
          안내합니다.
        </p>
      </section>
    </LegalPage>
  );
}
