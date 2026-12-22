# 한글담 v0.7 상업적 이용 및 재배포 검토

2026년 12월 22일에 웹앱과 오프라인 패키지의 배포 파일을 검토했습니다. **주요 코드와 동봉 글꼴의 라이선스는 조건을 지키면 영리 이용을 허용합니다.** 광고 수입이나 이용료 자체를 금지하는 조건은 확인되지 않았습니다. 다만 RHWP 엔진의 [Nimbus Roman 글자 폭 자료](#nimbus-roman-글자-폭-자료)는 권리 적용 범위에 불확실성이 남습니다. 이 쟁점은 현재의 무료 배포에도 관련이 있습니다.

| 사업 방식 | 판단과 운영 조건 |
| --- | --- |
| 온라인 사용 안내의 배너 광고 | 주요 오픈소스 조건상 가능. 문서와 광고를 서로 다른 출처에서 처리합니다. 별도로 광고 사업자의 사이트 승인과 이용자 동의 요건을 확인해야 합니다. |
| 유료 편집기·구독·유료 설치 지원 | 과금 가능. 브라우저가 JS·WASM·글꼴을 내려받는 웹 배포와 ZIP 배포 모두 관련 원문 및 저작권 고지를 유지합니다. MIT로 공개한 기존 코드에 대한 제3자의 이용·재배포 권한은 그대로 유지됩니다. |
| 선택형 유료 클라우드 동기화 | 현재 주요 코드의 조건에서 서비스 요금 금지는 확인되지 않았습니다. 별도 서버·추가 SDK의 권리와 개인정보 처리를 도입 전 검토해야 합니다. 현재 앱은 동기화를 제공하지 않습니다. 문서를 기기 밖으로 보내지 않는 현재 약속을 지키려면 자동 업로드를 추가하면 안 됩니다. |
| 글꼴 자체 판매·한컴 프로그램 재배포 | 이 검토로 허용되지 않습니다. OFL 글꼴 단독 판매는 금지되며 한컴 프로그램·상표·전용 글꼴에는 별도 권리가 있습니다. |

**출시 전 권고**는 수치 자료의 사용 범위를 권리자에게 서면 확인하거나 이를 별도 사용권이 명확한 자료로 바꾸고 엔진을 다시 빌드하는 것입니다. 기존 자료를 유지하고 AGPL이 적용된다면 적용 대상과 소스 제공 의무를 검토한 뒤 배포 조건을 확정하세요. 이 문서는 배포물과 공개 조건의 기술 검토입니다. 구체적인 권리 범위에 대한 법률 의견이나 광고 승인 보증을 제공하지 않습니다.

## 적용한 조치

| 구성요소 | 확인한 조건과 반영 위치 |
| --- | --- |
| 한컴 HWP 5.0 공개 명세 | 현행 안내와 참고한 PDF의 고지 문구를 화면·도움말·설명서·소스에 반영했습니다. 공식 명세는 원문 링크로 안내합니다. |
| 한글담 자체 코드 | [MIT 원문](public/licenses/HANGEULDAM-MIT.txt)과 저작권 표시를 웹앱과 ZIP에 함께 제공합니다. |
| RHWP core·Studio·SDK 0.9.0 | [엔진 MIT](public/licenses/rhwp/LICENSE), [SDK MIT](public/licenses/editor-sdk/LICENSE), [제3자 고지](public/licenses/rhwp/notices/THIRD_PARTY_LICENSES.md), [Cargo 의존성 고지](public/licenses/rhwp/CARGO-NOTICES.txt)를 제공합니다. |
| DOMPurify 3.5.2 | 원본의 `MPL-2.0 OR Apache-2.0` 중 Apache-2.0 옵션을 선택했습니다. [Apache 원문](public/licenses/dompurify/LICENSE)과 포함된 [Babel helper MIT](public/licenses/dompurify/Babel-helpers-LICENSE)를 제공합니다. |
| @noble/hashes 2.4.0 | Studio에서 사용하는 런타임 코드의 [MIT 원문](public/licenses/noble-hashes/LICENSE)을 보존했습니다. |
| CanvasKit/Skia 0.42.0 | [BSD-3-Clause](public/licenses/canvaskit/LICENSE)와 포함 라이브러리의 [별도 고지](public/licenses/canvaskit/README.txt)를 제공합니다. FreeType은 FTL 옵션을 선택했습니다. |
| 글꼴 | [읽기 화면 글꼴](public/fonts/)과 [Studio 글꼴 목록](public/studio/fonts/FONTS.md), 원문 라이선스·변경 manifest를 함께 제공합니다. |
| Caddy 2.11.4 | [Apache-2.0 원문](public/licenses/caddy/LICENSE)을 제공합니다. 운영 서버에서 실행하며 오프라인 앱에 Caddy 실행 파일을 포함하지 않습니다. |

저작권자와 허가문을 함께 제공하는 [MIT](https://opensource.org/license/mit), 저작권과 면책문을 보존하고 저작권자·기여자를 홍보에 무단 이용하지 않는 [BSD-3-Clause](https://opensource.org/license/bsd-3-clause), 원문·관련 고지 보존과 변경 파일 표시 등을 정하는 [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) 조건을 각각 적용합니다. 웹앱에서 [외부 구성요소와 원문](public/licenses.html)을 볼 수 있습니다.

## 한컴 공개 명세

본 제품은 한컴의 HWP 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다.

본 제품은 한글과컴퓨터의 한글 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다.

[한컴의 현행 사용권·저작권 안내](https://download.hancom.com/support/downloadCenter/hwpOwpml)는 공개 명세를 참고한 개발과 개발자에게 귀속되는 결과물의 저작권을 설명하며 제품의 각 구성물에 고지를 요구합니다. [참고한 HWP 5.0 revision 1.3 PDF](https://cdn.hancom.com/link/docs/%ED%95%9C%EA%B8%80%EB%AC%B8%EC%84%9C%ED%8C%8C%EC%9D%BC%ED%98%95%EC%8B%9D_5.0_revision1.3.pdf)의 문구도 유지했습니다. 공개 명세 자체를 배포할 때에는 최신 명세를 포함한 원본 또는 변경하지 않은 사본으로 제한됩니다. 한글담은 공식 문서 링크만 제공합니다. 한컴의 상용 프로그램·뷰어·DLL·전용 글꼴을 배포하지 않으며 공식 제품이나 제휴 제품으로 표시하지 않습니다.

This software is based in part on the work of the FreeType Team.

This software is based in part on the work of the Independent JPEG Group.

## 원본 소스와 수정사항 제공

RHWP의 기준은 [공식 v0.9.0](https://github.com/edwardkim/rhwp/tree/v0.9.0), commit `c9095c5f67632e6721e800ccc7fb43ea49d26682`입니다. [원본 소스 ZIP](public/source/rhwp-source-0.9.0-amo.zip), [SHA256SUMS](public/source/SHA256SUMS), [Studio 수정 패치](public/source/hangeuldam-studio.patch), [빌드 방법](public/source/BUILD.md)을 배포 경로에 제공합니다. 원본 ZIP의 SHA256는 `cb210f0ad6f54fe579cade87fa99fae87c85577dc87c8558e49cf1aa23236eea`입니다.

Studio 변경은 AI·한컴 컨트롤 연동·외부 웹 글꼴을 제외하는 빌드 설정, 원격 URL 문서 열기 제거, 로컬 글꼴 폴백, 외부 링크 차단, 저장 결과·내용 손실 보고와 편집 상태를 호스트에 전달하는 연결입니다. 동일한 WASM의 중복 배포를 줄인 기록은 [packaging.json](public/source/packaging.json)에 있습니다. 기존 엔진 WASM을 재사용했으며 Rust 엔진 자체를 재컴파일했다고 주장하지 않습니다.

원본 소스 아카이브는 앱에서 별도 다운로드할 수 있습니다. 실행에 필요하지 않은 큰 원본 소스는 Service Worker 캐시에 자동 저장하지 않습니다. 반면 실행 코드·폰트와 함께 제공해야 하는 라이선스 원문은 오프라인 실행 자산에 포함합니다. 재배포할 때에는 배포 폴더의 고지·소스·패치를 유지해야 합니다.

## 글꼴 확인과 유지할 조건

Studio의 실제 폰트 40개를 검사했습니다. 39개는 [font-notices.json](public/studio/fonts/licenses/font-notices.json)의 SHA256와 일치하고, `LatinModernMath-VariableOutline-subset.otf`는 [별도 변경 manifest](public/studio/fonts/MANIFEST-RHWP-LMM-VariableOutline.txt)의 SHA256와 일치합니다. 후자는 `RHWP LMM Variable Outline`으로 내부 이름을 변경했고 변형 내역을 기록합니다. 전체 `public/studio/fonts/licenses/`, `FONTS.md`, 변경 manifest를 함께 보존했습니다.

Nanum 및 대부분의 Studio 글꼴은 SIL OFL 1.1입니다. 저작권·라이선스 원문을 동봉한 소프트웨어 배포를 허용하며, 폰트 파일만 단독 판매하지 않아야 합니다. 수정 폰트에는 OFL과 예약된 글꼴 이름 조건이 적용됩니다. 문서 자체의 저작권을 OFL로 변경하는 조건은 아닙니다. [SIL OFL 공식 원문](https://openfontlicense.org/open-font-license-official-text/)

Latin Modern Math의 GUST Font License와 LPPL 원문도 보존했습니다. Cafe24 Ssurround/Supermagic과 Happiness Sans는 원본 PDF의 권리 안내 및 OFL 본문을 직접 확인했습니다. 개인·기업 사용과 소프트웨어 동봉 배포를 허용하며 폰트 단독 판매를 금지합니다. 일부 공급자의 안내에는 사용 이미지를 홍보에 활용할 수 있다는 설명이 있으므로 해당 브랜드 사용 정책을 별도로 변경해 표시하지 않습니다. [Cafe24 공식 안내](https://fonts.cafe24.com/), [Happiness Sans 공식 안내](https://thehyundaifont.com/)

소스의 한컴·Windows 글꼴 이름과 폴백 매핑은 해당 독점 글꼴 파일의 배포와 구분했습니다. 확인한 배포 폰트는 위 manifest의 공개 글꼴이며, 사용자가 여는 문서에 포함된 이미지·글꼴의 권리는 해당 권리자에게 있습니다.

## 확인한 파일과 감사 범위

- `public/vendor/rhwp.js`, `rhwp_bg.wasm`, `purify.es.mjs`는 설치한 동일 버전 npm 원본과 SHA256가 일치했습니다. RHWP의 `public/licenses/rhwp/notices/` 84개 원문도 npm 배포본과 일치했습니다.
- DOMPurify의 Apache 라이선스 선택과 regenerator helper의 MIT 고지를 구분했습니다. 근거는 [DOMPurify 원문](https://github.com/cure53/DOMPurify/blob/3.5.2/LICENSE)과 [Babel helpers 원문](https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE)입니다.
- 검토 시작 시점의 DOMPurify 3.4.17과 배포판 3.5.2의 Apache 원문은 동일합니다. [템플릿 옵션 관련 권고](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j)를 확인해 수정판으로 갱신했습니다. 한글담은 이 옵션을 사용하지 않고 SVG를 DOM 조각으로 받아 표시합니다.
- CanvasKit 고지에는 FreeType, HarfBuzz, ICU, libjpeg-turbo, libpng, libwebp, Wuffs, zlib, Brotli, 내장 NotoMono와 Emscripten 런타임의 원문을 보완했습니다. [고지 manifest](public/licenses/canvaskit/manifest.json)에 파일별 SHA256가 있습니다. 기준은 [Skia CanvasKit 0.42.0 공식 tag](https://skia.googlesource.com/skia/+/refs/tags/canvaskit/0.42.0/)의 기본 빌드 설정과 고정된 DEPS입니다.
- Studio의 production source에서 실제 사용하는 npm 외부 의존성은 `@noble/hashes`와 `canvaskit-wasm`입니다. `pngjs`·`pixelmatch`는 테스트용이며 AI SDK는 비활성 빌드에서 제외됩니다. 개발 의존성이 설치되어 있다는 이유만으로 모두 브라우저에 배포한다고 표시하지 않았습니다.
- 외부 QA 문서의 취득 출처·고정 커밋·체크섬은 [tests/fixtures.json](tests/fixtures.json)에 기록합니다. `.test-data/`의 테스트 문서와 설치용 `node_modules/`는 공개 앱 및 오프라인 실행 패키지에서 제외합니다. Studio의 미사용 예제 문서도 런타임 배포에서 제외했습니다.
- 프로젝트의 [MIT LICENSE](LICENSE)는 자체 코드에 적용하며 포함된 제3자 구성요소의 별도 조건을 대체하지 않습니다. Caddy는 서버 운영 도구로 구분했습니다. 향후 Caddy 실행 파일을 재배포하면 그 바이너리와 의존성의 배포 고지도 별도로 확인해야 합니다. [Caddy 공식 원문](https://github.com/caddyserver/caddy/blob/v2.11.4/LICENSE)

## Nimbus Roman 글자 폭 자료

RHWP의 [설명](https://github.com/edwardkim/rhwp/blob/v0.9.0/data/font-metrics/nimbus-roman/README.md)과 원본 ZIP의 `source.json`에 따르면 Nimbus Roman 네 가지 스타일의 글자 폭 수치를 추출했고 글꼴 프로그램과 윤곽은 복제하지 않았습니다. 배포 글꼴 목록에 Nimbus 파일은 없습니다. 원본 ZIP 안에 `scripts/extract_nimbus_roman_metrics.py` 생성 도구도 있습니다. 다만 `src/renderer/font_metric_nimbus_roman.rs`의 항목 수 70개를 초과하는 긴 글자 폭 배열 12개를 리틀 엔디언 16비트 정수로 바꿔 대조하니 **12개 모두 배포 중인 WASM에서 발견**됐습니다. 엔진에 관련 자료가 포함됐다고 판단한 근거입니다.

원본 글꼴의 [URW 예외 규정](https://github.com/ArtifexSoftware/urw-base35-fonts/blob/master/LICENSE)은 텍스트가 있는 PostScript 또는 PDF 문서에 글꼴을 포함하는 경우를 다룹니다. 편집기의 폭 수치 재사용까지 이 예외가 허용한다고 단정할 수 없습니다. [저작권자 고지](public/licenses/rhwp/notices/data/font-metrics/nimbus-roman/URW-FONT-NOTICE.txt), [AGPL 전문](public/licenses/rhwp/urw-base35/COPYING.txt), [예외 원문](public/licenses/rhwp/urw-base35/LICENSE.txt)을 함께 배포합니다.

[AGPL v3](https://opensource.org/license/agpl-v3)는 유료 배포를 허용합니다. 수치 자료가 보호 대상인지, 이를 담은 프로그램에 어느 범위까지 적용되는지는 파일 대조로 확정할 수 없습니다. 적용되면 배포하는 대상의 라이선스·고지와 대응 소스 제공 방식(제4~6조)을 검토해야 합니다. 적용 대상 프로그램을 수정했고 그 버전이 네트워크를 통한 원격 상호작용을 지원한다면 해당 사용자에 대한 소스 제공 의무(제13조)도 확인해야 합니다. 현재 제공하는 원본 ZIP과 수정 패치는 출처와 변경 내역을 공개하기 위한 조치입니다. 이들만으로 모든 의무를 충족한다고 전제하지 않습니다.

## 확인 방법과 남은 범위

Node.js와 Python 3.11 이상에서 `npm ci --ignore-scripts` 후 `python3 scripts/check-licenses.py`를 실행합니다. CI도 이 검사를 수행합니다. npm 원본과 RHWP 고지 84개, Studio 빌드 기록 87개, CanvasKit 목록 39개, 글꼴 42개, 고지 링크 및 한컴 문구를 대조합니다. Studio 빌드 기록 비교 시 엔진 중복 제거로 바뀐 경로 두 곳을 원래 경로로 되돌려 확인합니다.

[Rust 보충 고지](public/licenses/rhwp/CARGO-NOTICES.txt)는 원본 ZIP의 `Cargo.lock`에 고정된 레지스트리 패키지 400개에 대해 버전과 패키지 해시를 기록합니다. 라이선스·저작권 등 동일한 원문은 한 번만 수록해 287개로 묶었습니다. 검사는 잠금 파일의 패키지별 해시, 원문 참조와 각 원문의 길이 및 SHA-256을 대조합니다. `OR`는 선택 가능한 조건이고 `AND`는 병행 조건입니다. 예를 들어 `r-efi`는 MIT를 선택했고 `encoding_rs`는 BSD-3-Clause 고지도 함께 유지합니다. `webpki-roots`의 [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/)도 포함합니다.

Rust Cargo.lock의 라이선스 자료도 확인했지만 이 목록에는 native-only·빌드·테스트 의존성이 섞여 있습니다. upstream의 고지 전체를 보존한 사실은 실제 배포 WASM의 모든 전이 구성요소를 linker 단위로 대조한 완전한 SBOM을 확보한 것과 다릅니다. CanvasKit 목록 역시 공식 기본 빌드에 따른 보수적 고지 집합이며 npm 바이너리를 재현 빌드해 입증한 목록은 아닙니다. Emscripten 원문은 해당 Skia tag의 `bin/activate-emsdk`가 지정한 4.0.7을 기준으로 하며 출처를 고지에 기록했습니다.

구성요소·글꼴·빌드 옵션 또는 재배포 방식을 바꾸면 실제 포함 파일과 적용 라이선스를 다시 검토합니다.

## 광고 운영 전 확인

기본 배포에는 외부 광고 SDK 파일을 포함하지 않습니다. 별도 온라인 안내 페이지에서만 광고를 활성화할 수 있으며, [일반 광고의 클릭·조회 유도 금지](https://support.google.com/adsense/answer/48182?hl=ko)에 따라 문서 열기·편집·저장을 광고 시청에 연동하지 않습니다. 보상형 광고를 도입한다면 [별도 동의·건너뛰기·정상 이용 보장](https://support.google.com/adsense/answer/9121589?hl=ko) 조건을 확인해야 합니다.

게시 전 사이트 심사, 개인정보 고지, 해당 지역의 동의 절차와 [Google 인증 CMP 요건](https://support.google.com/adsense/answer/13554116?hl=ko)을 확인해야 합니다. [맞춤설정되지 않은 광고](https://support.google.com/adsense/answer/9042142?hl=ko)도 쿠키나 식별자를 사용할 수 있습니다. 광고 사업자와의 계약, 개인정보 관련 법령 준수, 상표·특허 조사 및 사용자가 연 문서 안의 이미지·글꼴 권리는 별도로 검토할 사항입니다.
