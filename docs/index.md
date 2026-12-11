---
# 整站只有这一页。下面每个 <section class="zh-section"> 是右栏的一节，文字可直接修改。
# 左栏的个人信息（头像、姓名、身份、邮箱等）在 docs/overrides/partials/zh-profile.html。
# （说明写在这里而不是 HTML 注释里，是因为 HTML 注释会原样出现在网页源码中。）

# 搜索引擎结果里显示的一句话介绍（大约 150 个字符以内）
description: "Zhe Hu (胡哲), M2 neuroscience student at Suzuki Lab, Hitotsubashi University. NeuroAI, computational neuroscience and brain–computer interfaces."

# 顶栏的页内导航：id 对应下面各 <section> 的 id，顺序就是导航里的顺序。新增一节时在这里加一行。
zh_nav:
  - { title: About, id: about }
  - { title: Research, id: research }
  - { title: Education, id: education }
---

<section class="zh-section zh-section--first" id="about" markdown="0">
  <h2 class="zh-title">About Me</h2>
  <p class="zh-lead">I'm passionate about understanding the brain through computational approaches, with a main focus on NeuroAI and a growing interest in brain–computer interfaces.</p>
</section>

<section class="zh-section" id="research" markdown="0">
  <h2 class="zh-title">Research</h2>
  <ul class="zh-rows">
    <li>
      <h3 class="zh-row__name">Whole-Brain fMRI Decoding of Subjective Food Value: Cross-Participant Generalization and Spatial Attribution</h3>
      <p class="zh-row__meta">
        <span class="zh-row__label">Preprint 2026</span>
        <a href="https://github.com/BoneWise/food-decoding-fmri" target="_blank" rel="noopener noreferrer">Code</a>
        <a href="https://github.com/BoneWise/food-decoding-fmri/blob/main/paper/main.pdf" target="_blank" rel="noopener noreferrer">Manuscript</a>
      </p>
    </li>
    <li>
      <h3 class="zh-row__name">Food Representations in Vision and Vision–Language Models</h3>
      <p class="zh-row__meta">
        <span class="zh-row__label">Ongoing</span>
        <a href="https://github.com/BoneWise/foodLLM" target="_blank" rel="noopener noreferrer">Results</a>
      </p>
    </li>
  </ul>
</section>

<section class="zh-section" id="education" markdown="0">
  <h2 class="zh-title">Education</h2>
  <ul class="zh-rows">
    <li>
      <h3 class="zh-row__name">M2 in Neuroscience (Current)</h3>
      <p class="zh-row__meta"><span class="zh-row__label">2025–2027</span>Suzuki Lab, Hitotsubashi University, Japan</p>
    </li>
    <li>
      <h3 class="zh-row__name">B.Eng. in Software Engineering</h3>
      <p class="zh-row__meta"><span class="zh-row__label">2020–2024</span>Henan University, China</p>
    </li>
  </ul>
</section>
