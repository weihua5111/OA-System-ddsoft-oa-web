# SiRuan Open License 1.0

`SPDX-License-Identifier: LicenseRef-SiRuan-Open-1.0`

**Copyright Holder**: Guangdong Siruan Information Technology Co., Ltd.
**Version**: 1.0 | **Effective Date**: 2026-11-30
**Software**: SiRuan OA Frontend (repository `oa-web`)
**Source Repository**: https://gitcode.com/chen-weihua/oa-web

> This English text is a reference translation. The Chinese text in [`LICENSE`](./LICENSE) prevails.

## Preamble

This is a source-code license that permits free use, modification, distribution and commercial exploitation.

It has exactly one condition: you must keep the "Technical Support" entry and its dialog box in the user interface.

If you comply, you may use this software in any way, including for commercial purposes, modification and closed-source redistribution. As for the acts of using, copying, modifying, merging, publishing, distributing, sublicensing and commercially exploiting the Software, no fee, no registration and no prior written permission is required.

To be clear: removing the UI Attribution is not one of those acts and is not granted free of charge under this Agreement. If removal is genuinely needed, a separate written authorisation must be obtained and a licence fee paid under Article 2.6.

If you do not comply, you have no license to this software at all.

## License Basis (Explanatory)

The scope of the grant in this Agreement — use, copy, modify, merge, publish, distribute, sublicense and commercial exploitation, together with the "AS IS, without warranty" disclaimer — is modelled on the MIT License, with one additional condition: retention of the UI Attribution (Article 2).

This Agreement may therefore be summarised as **"MIT grant scope + UI Attribution retention condition"**.

Note, however, that this Agreement as a whole is **not** the MIT License. Its SPDX identifier is `LicenseRef-SiRuan-Open-1.0`; it must not be labelled as MIT, MIT License, or any OSI-approved license. The additional condition is an integral part of this Agreement: failure to comply means no license is granted, which differs from the unconditional grant of MIT.

Upstream MIT components included in the Software (such as RuoYi-Vue-Plus and Soybean Admin) remain licensed under their original MIT terms. Their copyright and license notices are shipped with the repository (see Appendix A and NOTICE) and are unaffected by this Agreement.

## Article 1 — Definitions

1.1 **Software** means all source code, build artifacts, configuration files, documentation and subsequent versions contained in this repository.

1.2 **UI Attribution** means the "Technical Support" text entry on the login page and at the top-right of the home page after login (inside the user avatar drop-down menu), together with the explanatory dialog that opens when the entry is clicked.

1.3 **Explanatory Dialog** means the dialog shown after clicking "Technical Support", containing the name of the copyright holder, a notice of this license and the source repository address.

1.4 **You** means any natural person, legal entity or other organization exercising the rights granted by this license.

## Article 2 — Retention of UI Attribution (Sole License Condition)

2.1 On the login page and at the top-right of the home page after login, the "Technical Support" entry text and the dialog that opens on click must be retained. You must not delete, hide, blank out or rewrite its link.

2.2 Location and form:

- (a) **Login page**: a visible position in the footer area, displaying the text "Technical Support";
- (b) **Home page after login**: inside the user avatar drop-down menu at the right of the top navigation bar, displaying the menu item "Technical Support";
- (c) Clicking either entry "Technical Support" must open the Explanatory Dialog. The content of the dialog must not be modified: it must contain at least the name of the copyright holder, a notice of this license and the source repository address, and must be identical to the version officially published by the copyright holder.

2.3 Any of the following constitutes failure to retain the UI Attribution under this Article:

- (a) deleting, commenting out, or excluding by conditional compilation the relevant code, template or i18n entries;
- (b) hiding via CSS or styling, moving outside the viewport, shrinking to illegibility, making transparent or matching the background color;
- (c) blanking the configuration value or turning off the display switch so that the entry is not rendered or the dialog does not open;
- (d) replacing, deleting, adding to or rewriting the entry text or icon, or modifying any text, link or contact detail in the Explanatory Dialog;
- (e) rewriting, redirecting, truncating or replacing the entry link or the repository address inside the dialog;
- (f) removing or overriding it at runtime through build scripts, deployment configuration, reverse proxy or injected scripts;
- (g) decompiling or repackaging the software with the attribution removed.

2.4 If a distributed version you obtained lacks any of the above attributions, or any attribution cannot be displayed and clicked normally, the distributor is deemed not to have granted a license under this Agreement. You should obtain a compliant version from the copyright holder's official repository; continued use of a non-compliant version does not constitute licensed use under this Agreement.

2.5 The content of the Explanatory Dialog is determined by the version officially published by the copyright holder. Adjusting only visual styling (colours, corner radius, spacing, font size) without changing text content or links does not constitute modification; deleting or altering text, replacing links, hiding fields, or adding statements inconsistent with the official version does constitute modification.

2.6 Removal Authorisation (Separate Authorisation)

- (a) The UI Attribution described in Article 2.1 **may be removed**, provided that prior written authorisation is obtained from the copyright holder;
- (b) upon authorisation, the authorised party may remove, hide, blank out or rewrite the attribution within the authorised scope, and Article 2 shall no longer apply to it;
- (c) the authorisation letter shall state: the authorised entity, the software version, the scope of the attribution (entry / dialog / link), the term, the purpose and the consideration;
- (d) without written authorisation, Article 2 continues to apply; any breach is dealt with under Article 4;
- (e) removal authorisation is charged **per authorised entity**, at a standard rate of:
  - **general VAT taxpayer: RMB 2,400 per authorised entity per year** (in words: two thousand four hundred yuan);
  - **small-scale VAT taxpayer: RMB 1,900 per authorised entity per year** (in words: one thousand nine hundred yuan).

  "One authorised entity" means a single legal person or other organisation; branches lawfully established by the same entity count as the same entity, while its parent company, subsidiaries, sister companies and other affiliates are charged separately. The taxpayer category is determined by the entity's valid tax registration status at the time of signing; for natural persons and other cases where the category does not apply, the parties shall specify it in the authorisation letter. A discount is available for terms of two years or more. The specific quotation, discount and settlement terms are subject to the authorisation letter signed by both parties. Enquiries: czyweihua@vip.qq.com.

## Article 3 — Grant of License

Subject to your continued compliance with Article 2, the copyright holder grants you a worldwide, royalty-free, non-exclusive, sublicensable copyright license to:

3.1 use, copy, modify, merge, publish and distribute the Software;

3.2 use the Software for any purpose, including commercial use, internal operation and delivery to third parties;

3.3 redistribute modified versions under any license, including a proprietary license, without any obligation to disclose your modifications;

3.4 exercise the above rights without payment, registration or prior written permission. This paragraph applies only to the acts listed in 3.1 to 3.3 and does not cover the removal under Article 2.6;

3.5 where removal authorisation has been obtained under Article 2.6, the remaining rights under Article 3 are unaffected.

## Article 4 — Exclusion of License

4.1 If you fail to comply with Article 2, or remove the UI Attribution without the written authorisation required by Article 2.6, all rights granted under this Agreement terminate automatically from the date of non-compliance, and any use of the Software by you is unlicensed use.

4.2 The copyright holder reserves all rights not expressly granted.

## Article 5 — Third-Party Components

Third-party components, fonts, icons and data resources included in the Software are licensed under their respective terms and are not governed by this Agreement. In case of conflict, the third-party license prevails.

## Article 6 — Disclaimer of Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OF THE SOFTWARE.

## Article 7 — Termination and Reinstatement

7.1 If you breach Article 2, this Agreement terminates automatically.

7.2 If, within 30 days after receiving notice from the copyright holder, you restore the UI Attribution required by Article 2 and cease all non-compliant use, this Agreement is reinstated from the date of restoration.

7.3 Termination does not affect the copyright holder's right to claim for infringement committed before termination.

## Article 8 — Miscellaneous

8.1 This Agreement is governed by the laws of the People's Republic of China.

8.2 Disputes arising from this Agreement shall be submitted to the competent people's court at the place of the copyright holder.

8.3 If any provision is held invalid, the remaining provisions remain in full force.

8.4 The Chinese version prevails; this English version is for reference only.

---

Copyright Holder: Guangdong Siruan Information Technology Co., Ltd.
Source Repository: https://gitcode.com/chen-weihua/oa-web
Contact: czyweihua@vip.qq.com
