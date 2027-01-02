(() => {

'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol) && !x.username && !x.password ? x.href:''}catch{return ''}};
const links=(name,url,cls='',hint='')=>safe(url)?`<a href="${h(safe(url))}" target="_blank" rel="noopener noreferrer" class="${cls}" ${hint?`title="${h(hint)}"`:''}>${name}</a>`:name;
const icons={
 share:'M12 15V3M7 8L12 3L17 8M6 11H4V21H20V11H18',
 stream:'M8 6H21M8 12H21M8 18H21M3 6H4M3 12H4M3 18H4',
 bookmark:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',
 radio:'M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M8 8a5.6 5.6 0 0 0 0 8M16 8a5.6 5.6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
 gear:'M4 7H13M17 7H21M3 17H7M11 17H21M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 search:'M3 10.5a7.5 7.5 0 1 1 15 0a7.5 7.5 0 1 1-15 0M16 16L21 21',
 calendar:'M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 14H10M14 14H16M8 17H10',
 filter:'M3 5H21L14 13V19L10 21V13Z',
 lang:'M2 5H14M8 3V5M12 5Q11 13 3 16M5 9Q7 13 11 15M12 21L17 9L22 21M14 17H20',
 save:'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',
 x:'M5 5L19 19M5 19L19 5',up:'M5 19L19 5M6 5H19V18',down:'M6 9L12 15L18 9',
 prev:'M14 6L8 12L14 18',next:'M10 6L16 12L10 18',top:'M5 12L12 5L19 12M12 5V21',
 read:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12L11 15L16 9',
 done:'M3 12L8 17L18 7M12 17L22 7'
};
const ico=k=>`<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
$$('[data-icon]').forEach(e=>e.innerHTML=ico(e.dataset.icon));
const feed=window.UMBRELLA_FEED||{papers:[],topics:[],sources:[],mode:'empty'};
// Cold-start display review only. Keep the fetched index, publication facts and
// fetched machine translations untouched as run evidence; never display a held translation.
const readingReview=Object.freeze({"doi:10.1038/s41589-026-02414-8":{"original":"Twisting covalent protein modifications into neoantigen prodrugs","zh":"将蛋白质共价修饰转化为新抗原前药"},"doi:10.1002/advs.79359":{"original":"Targeting Ferroptotic Susceptibility Through circSHC2 Restoration Enhances Bevacizumab Efficacy in Hepatocellular Carcinoma.","zh":"恢复 circSHC2 表达以调节铁死亡易感性，增强贝伐珠单抗对肝细胞癌的疗效"},"doi:10.1007/s11154-026-10117-7":{"original":"Solute carrier transporters in diabetes mellitus: β-cell dysfunction, interorgan substrate allocation and therapeutic targeting.","zh":"糖尿病中的溶质载体转运蛋白：β 细胞功能障碍、器官间底物分配与治疗靶点"},"doi:10.1002/advs.79118":{"original":"SELENOP+ Macrophages Drive Ferroptosis Resistance in Lung Squamous Cell Carcinoma via Phospholipid Metabolic Rewiring and Selenoprotein Signaling.","zh":"SELENOP⁺ 巨噬细胞通过磷脂代谢重编程和硒蛋白信号促进肺鳞癌铁死亡抵抗"},"doi:10.1002/advs.79293":{"original":"Repurposing mRNA Vaccines as Universal Boosters to Potentiate Adoptive T Cell Therapy for Solid Tumors.","zh":"将 mRNA 疫苗用作通用增强剂，强化实体瘤的过继性 T 细胞治疗"},"doi:10.1088/2057-1976/aecb7c":{"original":"Recent research progress on microneedles: design, fabrication and therapeutic applications in diabetic wound healing.","zh":"微针研究新进展：设计、制备及其在糖尿病创面愈合中的应用"},"doi:10.1002/adma.76160":{"original":"Liposomal Stiffness Enables Localized Mechanoadjuvanticity for Safe Cancer Vaccination","zh":"利用脂质体刚度产生局部力学佐剂效应，提高肿瘤疫苗接种的安全性"},"doi:10.1021/acsami.6c21045":{"original":"Dual-Responsive Hydrogel Microspheres Deliver Ganoderic Acid A-Quantum Dot-EV-Mito Complexes to Attenuate Mitochondrial Dysfunction and Early Osteoarthritis Progression.","zh":"双响应水凝胶微球递送灵芝酸 A–量子点–EV–Mito 复合物，缓解线粒体功能障碍并延缓早期骨关节炎进展"},"doi:10.1097/mop.0000000000001649":{"original":"Diffuse midline glioma: from deeper biologic understanding to clinical progress.","zh":"弥漫性中线胶质瘤：从生物学认识的深化到临床进展"},"doi:10.1080/03639045.2026.2776147":{"original":"Chitosan/PVA hydrogel film as a bioactive dressing for accelerated healing of infected wounds","zh":"壳聚糖／聚乙烯醇水凝胶膜作为生物活性敷料促进感染创面愈合"},"doi:10.1021/acs.molpharmaceut.6c01050":{"original":"Characterization of the Peptide−Preservative Interaction: Effect of Excipients on the Phase Separation of Semaglutide by Small-Angle X-ray Scattering, Small-Angle Neutron Scattering, and Fractal Analysis","zh":"多肽与防腐剂的相互作用：用小角 X 射线散射、小角中子散射和分形分析研究辅料对司美格鲁肽相分离的影响"},"doi:10.1186/s13045-026-01881-9":{"original":"Antibody-drug conjugates: payload disposition and organ-specific toxicities.","zh":"抗体偶联药物：载荷在体内的处置与器官特异性毒性"},"doi:10.1021/acsami.6c20963":{"original":"An Injectable Hydrogel Incorporating Tanshinone IIA-Loaded Cerium Metal–Organic Framework Nanocomposites for Myocardial Infarction Therapy","zh":"负载丹参酮 IIA 的铈基金属有机框架纳米复合材料与可注射水凝胶用于心肌梗死治疗"},"doi:10.1002/epi.70654":{"original":"Time-to-prerandomization seizure count design sufficiently evaluated safety and tolerability conclusions of four phase 3 clinical trials in primary generalized tonic-clonic seizures.","zh":"以发作次数达到随机分组前水平所需时间为终点的设计，可充分评估四项原发性全面性强直阵挛发作Ⅲ期试验的安全性和耐受性结论"},"doi:10.1021/acs.molpharmaceut.6c00840":{"original":"Physiologically Based Pharmacokinetic Modeling Facilitates Prediction of Clobetasol Propionate Skin Permeation Enhancement In Vitro: A Propylene Glycol Case Study","zh":"用生理药代动力学模型预测丙酸氯倍他索体外经皮渗透的增强效应：以丙二醇为例"},"doi:10.1111/cen.70249":{"original":"Is There Sufficient Evidence for the Clinical Benefits of Modified-Release Hydrocortisone?","zh":"调释氢化可的松的临床获益有充分证据支持吗？"},"doi:10.1177/10668969261511042":{"original":"Incidental Postoperative Iatrogenic Colorectal Kaposi Sarcoma in a Patient Receiving Chronic Immunosuppressive Therapy for Refractory Ulcerative Colitis: A Case Report and Review of the Literature.","zh":"难治性溃疡性结肠炎患者长期接受免疫抑制治疗，术后偶然发现医源性结直肠卡波西肉瘤：病例报告与文献回顾"},"doi:10.1111/cas.70619":{"original":"Enhanced Antitumor Utility of Mitochondrial Complex I Inhibitor Mubritinib Using a Drug Delivery Strategy.","zh":"利用药物递送策略增强线粒体复合物 I 抑制剂 Mubritinib 的抗肿瘤作用"},"doi:10.1021/acs.molpharmaceut.6c00881":{"original":"Beyond Binding Basics: Dual-Target Chelator Efficacy against Monoclonal Antibody Oxidation and Polysorbate 80 Oxidation","zh":"不止于结合：螯合剂对单克隆抗体和聚山梨酯 80 氧化的双重抑制作用"},"doi:10.1080/03639045.2026.2770214":{"original":"A candidate delivery system for passive targeting to tumor: I. development, optimization and stability of chitosan nanoparticles","zh":"肿瘤被动靶向递送候选系统（一）：壳聚糖纳米粒的开发、优化与稳定性"},"doi:10.3390/pharmaceutics18121642":{"original":"Pharmacokinetic Analysis of Faricimab in Human Aqueous Humor Using nSMOL-LC-MS/MS","zh":"采用 nSMOL-LC-MS/MS 分析法瑞西单抗在人眼房水中的药代动力学"},"doi:10.3390/pharmaceutics18121641":{"original":"Advances in Stimuli-Responsive Polymer–Lipid Hybrid Nanoparticles for Organ-Selective mRNA Delivery","zh":"用于器官选择性 mRNA 递送的刺激响应型聚合物–脂质杂化纳米粒研究进展"},"doi:10.1080/1061186x.2026.2772447":{"original":"Tailoring ultradeformable nanovesicles for improved ocular delivery of gatifloxacin: a quality by design approach for enhanced corneal permeability and antimicrobial efficacy","zh":"优化超变形纳米囊泡以改善加替沙星眼部递送：采用质量源于设计方法提高角膜通透性与抗菌效力"},"doi:10.3389/fonc.2026.2033170":{"original":"Case Report: Repeated transarterial embolization and chemoembolization integrated with systemic therapy for life-threatening hemorrhage from a giant fungating locally advanced breast cancer - a five-year follow-up.","zh":"病例报告：反复经动脉栓塞及化疗栓塞联合全身治疗控制巨大蕈状局部晚期乳腺癌危及生命的出血，随访五年"},"doi:10.1007/s11095-026-04180-7":{"original":"Dermal PBPK Modelling of Clobetasol Propionate Topical Cream: Guiding IVPT Study Design and Assessing the Impact of Globule Size on Skin Permeation","zh":"丙酸氯倍他索外用乳膏的皮肤 PBPK 建模：指导体外渗透试验设计并评估乳滴粒径对经皮渗透的影响"},"doi:10.1126/scitranslmed.aei5938":{"original":"Use of split intein and myotropic AAV vectors enables effective preclinical gene therapy for dysferlinopathy","zh":"利用分体内含肽和嗜肌性 AAV 载体实现针对 Dysferlin 相关肌病的有效临床前基因治疗"},"doi:10.1186/s12951-026-05025-6":{"original":"Rewiring lysosomal redox homeostasis for ferroptosis-amplified sonodynamic cancer therapy.","zh":"重塑溶酶体氧化还原稳态，以铁死亡增强肿瘤声动力治疗"},"doi:10.1186/s12951-026-05066-x":{"original":"Recent advances in nanomaterial-enabled functional hydrogels for sports injuries: from targeted therapy and tissue regeneration to closed-loop theranostics and clinical translation.","zh":"纳米材料赋能功能水凝胶在运动损伤中的研究进展：从靶向治疗、组织再生到闭环诊疗一体化与临床转化"},"doi:10.1186/s12967-026-09022-z":{"original":"An engineered AAV variant with high-efficiency outer retinal tropism for gene delivery.","zh":"用于基因递送的工程化 AAV 变体对视网膜外层具有高效趋向性"}});
const initialTitleReview=new Set(["doi:10.1002/adma.76160", "doi:10.1002/advs.79118", "doi:10.1002/advs.79293", "doi:10.1002/advs.79359", "doi:10.1002/epi.70654", "doi:10.1007/s11095-026-04180-7", "doi:10.1007/s11154-026-10117-7", "doi:10.1021/acs.molpharmaceut.6c00840", "doi:10.1021/acs.molpharmaceut.6c00881", "doi:10.1021/acs.molpharmaceut.6c01050", "doi:10.1021/acsami.6c20963", "doi:10.1021/acsami.6c21045", "doi:10.1038/s41589-026-02414-8", "doi:10.1080/03639045.2026.2770214", "doi:10.1080/03639045.2026.2776147", "doi:10.1080/1061186x.2026.2772447", "doi:10.1088/2057-1976/aecb7c", "doi:10.1097/mop.0000000000001649", "doi:10.1111/cas.70619", "doi:10.1111/cen.70249", "doi:10.1126/scitranslmed.aei5938", "doi:10.1177/10668969261511042", "doi:10.1186/s12951-026-05025-6", "doi:10.1186/s12951-026-05066-x", "doi:10.1186/s12967-026-09022-z", "doi:10.1186/s13045-026-01881-9", "doi:10.3389/fonc.2026.2033170", "doi:10.3390/pharmaceutics18121641", "doi:10.3390/pharmaceutics18121642"]);
const abstractReviewHold=new Set(["doi:10.1002/advs.79118", "doi:10.3390/pharmaceutics18121641", "doi:10.3390/pharmaceutics18121642"]);
const abstractReadingReview=Object.freeze({"doi:10.1002/advs.79118":{"abstract":"ABSTRACT The dynamic evolution of the tumor microenvironment (TME) is a critical driver of cancer progression and therapy resistance in lung squamous cell carcinoma (LUSC). This study utilized single‐cell RNA sequencing on patient‐matched normal, early‐stage, and mid‐stage tissues to systematically reveal the dynamic remodeling of the TME during LUSC progression. Macrophages were identified as pivotal signaling hubs, with a distinct SELENOP+ subset exhibiting both activation and immunosuppressive signatures. This subset significantly expands in mid‐stage tumors and drives progression through a dual mechanism: on one hand, it secretes SELENOP to activate the LRP8/GPX4 antioxidant pathway in cancer cells, forming a direct “shield” against ferroptosis; on the other, it reprograms its own lipid metabolism to suppress the synthesis and transfer of pro‐ferroptotic polyunsaturated phospholipids. Stable isotope tracing confirmed reduced phospholipid transfer, and Mendelian randomization analysis supported a causal link between systemic phospholipid levels and increased lung cancer risk. Targeted delivery of SELENOP‐silencing nanoliposomes in a mouse model effectively inhibited tumor growth, restored ferroptosis sensitivity (evidenced by increased lipid peroxidation), and mitigated immunosuppressive T‐cell features, offering a promising strategy to overcome therapy resistance in LUSC.","zh":"肿瘤微环境（TME）的动态演变是肺鳞状细胞癌（LUSC）进展和治疗耐药的重要驱动因素。本研究对按患者配对的正常组织、早期和中期肿瘤组织进行单细胞 RNA 测序，系统揭示了 LUSC 进展过程中肿瘤微环境的动态重塑。研究发现，巨噬细胞是重要的信号传递枢纽，其中一个独特的 SELENOP⁺ 亚群同时具有活化和免疫抑制特征。\n\n这一亚群在中期肿瘤中显著扩增，并通过两种机制推动肿瘤进展：一方面，它分泌 SELENOP，激活癌细胞的 LRP8/GPX4 抗氧化通路，直接为癌细胞抵御铁死亡提供保护；另一方面，它重编程自身的脂质代谢，抑制促进铁死亡的多不饱和磷脂的合成与转移。稳定同位素示踪证实磷脂转移减少；孟德尔随机化分析支持全身磷脂水平与肺癌风险升高存在因果联系。\n\n在小鼠模型中，靶向递送用于沉默 SELENOP 的纳米脂质体有效抑制了肿瘤生长，恢复了铁死亡敏感性（表现为脂质过氧化增加），并减弱了 T 细胞的免疫抑制特征。这为克服 LUSC 的治疗耐药提供了一个有潜力的策略。"},"doi:10.1021/acs.molpharmaceut.6c00840":{"abstract":"Abstract Excipients are frequently used in dermal formulations to increase the active pharmaceutical ingredient (API)’s permeability through the stratum corneum (SC), the skin’s main physical barrier to permeation. Empirical quantitative structure−activity relationships (QSARs) predicting API permeation changes from an excipient’s molecular descriptors are useful in formulation design. QSARs are, however, dependent on the quality of their training and test datasets. We investigated the use of dermal physiologically based pharmacokinetic (PBPK) modeling to predict skin permeation changes due to propylene glycol (PG). In vitro permeation tests (IVPTs) were performed to quantify the permeation of PG and the API clobetasol propionate (CbP) from the commercial Dermovate cream and from in-house Dermovate cream-matched, in composition, formulations of varying PG content. Measured formulation characteristics were used to develop PBPK models simulating the IVPT experiments. The impact of PG on CbP permeation was further captured through an SC permeability scalar, a nonmechanistic multiplier of the rate of permeation across the SC, built into the PBPK models. Predicted CbP cumulative receptor amounts increased with the predicted extent of PG permeation in the SC, in agreement with PG-dose-dependent permeation enhancement reported in the literature. Overall, PG and CbP permeation predictions met predefined acceptance criteria of model performance, with most predicted cumulative receptor amounts within twofold of the observed values. However, the observed CbP skin retention amounts were overpredicted. Improving those predictions may require mechanistically modeling the SC intercellular lipid disorder reportedly caused by PG. Overall, this work paves the way for more mechanistic investigations of excipient-mediated skin permeation modifications through the integration of IVPT and PBPK modeling.","zh":"在皮肤给药制剂中，常加入辅料以提高活性药物成分（API）穿过角质层（SC）的能力；角质层是皮肤阻碍渗透的主要物理屏障。基于辅料分子描述符预测 API 渗透变化的经验性定量构效关系（QSAR）有助于制剂设计，但其表现依赖于训练集和测试集的质量。本研究考察了能否用皮肤生理药代动力学（PBPK）模型预测丙二醇（PG）引起的经皮渗透变化。\n\n研究者开展体外渗透试验（IVPT），定量测定 PG 和活性成分丙酸氯倍他索（CbP）从市售 Dermovate 乳膏及一系列自制乳膏中的渗透情况。自制乳膏以 Dermovate 的组成为参照，设置不同 PG 含量。研究者利用实测制剂特性建立 PBPK 模型，以模拟 IVPT；并在模型中引入角质层渗透倍率系数，用这一不依赖具体机制的乘数调整跨角质层渗透速率，进一步描述 PG 对 CbP 渗透的影响。\n\n模型预测的 CbP 在接收侧的累积透过量随预测的 PG 在角质层中渗透程度增加而上升，与文献报道的 PG 剂量依赖性促渗作用一致。总体而言，PG 和 CbP 的渗透预测达到预先设定的模型性能验收标准，接收侧累积透过量的预测值多数为实测值的 0.5 至 2 倍。不过，模型高估了 CbP 在皮肤中的滞留量。要提高这项预测的准确性，可能需要对据报道由 PG 引起的角质层细胞间脂质结构紊乱建立机制模型。本研究将 IVPT 与 PBPK 建模结合，为进一步从机制上研究辅料如何改变经皮渗透奠定了基础。"},"doi:10.3390/pharmaceutics18121642":{"abstract":"Background/Objectives: Faricimab is a bispecific antibody that targets vascular endothelial growth factor A and angiopoietin-2. It is being used increasingly to treat retinal vascular diseases. However, human ocular pharmacokinetic data after intravitreal faricimab injection remain limited. In this study, we quantified faricimab concentrations in human aqueous humor after intravitreal injection and estimated its apparent aqueous humor half-life using nano-surface and molecular-orientation limited proteolysis coupled with liquid chromatography–tandem mass spectrometry (nSMOL-LC-MS/MS). Methods: Thirty-seven aqueous humor samples from 30 eyes of 29 patients were analyzed. Samples were collected during clinically scheduled procedures after first or repeated intravitreal faricimab injections. The median interval between the index injection and sampling was 26.0 days (interquartile range [IQR], 17.0–26.0 days). The apparent aqueous humor half-life was estimated by fitting a one-compartment model to pooled concentration–time data. Sensitivity analyses examined effects of sampling-time restrictions, exclusion of samples below the lower limit of quantification, and adjustment for the modeled contribution of the preceding faricimab administration. Results: Twenty-two samples had quantifiable faricimab concentrations, and 15 were below the lower limit of quantification. The estimated apparent aqueous humor half-life was 6.83 days (95% confidence interval [CI], 4.99–10.80 days). Sensitivity analyses yielded half-life estimates ranging from 6.22 to 9.38 days. An exploratory adjustment for the modeled contribution of the preceding faricimab administration yielded an estimate of 6.76 days. Conclusions: Mass spectrometry-based measurements yielded an estimated apparent aqueous humor half-life of approximately 6.8 days for faricimab. This model-dependent estimate provides information on aqueous humor pharmacokinetics, although interpretation is limited by sparse sampling and handling of concentrations below the quantification limit.","zh":"背景与目的：法瑞西单抗是靶向血管内皮生长因子 A 和血管生成素-2 的双特异性抗体，正越来越多地用于治疗视网膜血管疾病。但在玻璃体腔注射法瑞西单抗后，其在人体眼内的药代动力学数据仍然有限。本研究采用纳米表面与分子取向限制性蛋白水解联合液相色谱–串联质谱（nSMOL-LC-MS/MS），定量测定玻璃体腔注射后人体房水中的法瑞西单抗浓度，并估算其在房水中的表观半衰期。\n\n方法：共分析 29 名患者 30 只眼的 37 份房水样本。样本在首次或重复接受法瑞西单抗玻璃体腔注射后，于临床原定操作期间采集。作为分析起点的注射至采样的中位间隔为 26.0 天（四分位距：17.0–26.0 天）。研究者以一室模型拟合合并后的浓度–时间数据，估算房水表观半衰期。敏感性分析考察了限制采样时间、排除低于定量下限的样本，以及根据模型估计的上一次法瑞西单抗给药贡献进行校正所产生的影响。\n\n结果：22 份样本的法瑞西单抗浓度可定量测得，15 份低于定量下限。估计的房水表观半衰期为 6.83 天（95% 置信区间：4.99–10.80 天）。敏感性分析得到的半衰期估计值为 6.22–9.38 天。根据模型估计探索性校正前一次给药的贡献后，估计值为 6.76 天。\n\n结论：根据质谱测量结果，法瑞西单抗在房水中的表观半衰期估计约为 6.8 天。这一依赖模型的估计为了解该药的房水药代动力学提供了信息；但由于采样稀疏，且结果受低于定量下限的数据处理方法影响，解读仍有限制。"},"doi:10.3390/pharmaceutics18121641":{"abstract":"Messenger RNA (mRNA) therapeutics are limited by extracellular instability, inefficient cytosolic delivery, and inadequate tissue selectivity. Polymer–lipid hybrid nanoparticles (PLHNs) combine the structural and chemical tunability of polymers with the membrane-interactive properties of lipids, providing a versatile platform for improving mRNA protection, intracellular trafficking, and tissue-specific delivery. This review critically examines advances in stimuli-responsive PLHNs for organ-selective mRNA delivery, focusing on how polymer chemistry, lipid composition, nanoparticle architecture, and formulation parameters influence delivery performance. pH-, redox-, reactive oxygen species (ROS)-, enzyme-, hypoxia-, and externally responsive strategies are evaluated according to the strength of evidence for functional mRNA delivery, while related polymeric and lipid systems are considered as supporting mechanistic evidence. Attention is given to lung, spleen, liver, pancreas, and brain delivery, including emerging selective organ targeting (SORT) and polymer–lipid integrated nanoparticle strategies. Current evidence indicates that pH- and redox-responsive mechanisms are comparatively well established, whereas direct evidence integrating stimulus responsiveness with organ-selective PLHN-mediated mRNA expression remains limited. Biological barriers, manufacturing, stability, and emerging quantitative and AI/ML-guided formulation approaches are also discussed. Future progress will depend on integrating composition-driven tissue selectivity with biologically appropriate intracellular activation while maintaining simplicity, reproducibility, safety, and scalability.","zh":"信使 RNA（mRNA）疗法受到细胞外稳定性不足、递送至细胞质效率低以及组织选择性不足的限制。聚合物–脂质杂化纳米颗粒（PLHNs）结合了聚合物结构和化学性质的可调性与脂质和细胞膜相互作用的能力，为改善 mRNA 保护、细胞内转运和组织特异性递送提供了一个灵活的平台。\n\n本综述评析了用于器官选择性 mRNA 递送的刺激响应型 PLHNs 的研究进展，重点讨论聚合物化学性质、脂质组成、纳米颗粒结构及制剂参数如何影响递送表现。文章根据实现功能性 mRNA 递送的证据强弱，评估了对 pH、氧化还原状态、活性氧（ROS）、酶、低氧和外部刺激作出响应的策略；并将相关聚合物和脂质递送系统的研究纳入机制佐证。文章讨论了向肺、脾、肝、胰腺和脑递送的研究，包括新兴的选择性器官靶向（SORT）及聚合物–脂质一体化纳米颗粒策略。\n\n现有证据表明，pH 和氧化还原响应机制相对成熟；但将刺激响应与 PLHNs 介导的器官选择性 mRNA 表达相结合的直接证据仍然有限。文章还讨论了生物屏障、生产制造、稳定性，以及新兴的定量方法和人工智能／机器学习辅助制剂设计方法。未来的进展取决于能否将由组分决定的组织选择性与符合生物学条件的细胞内激活相结合，同时保持体系简洁、可重复、安全并可规模化。"}});
const canonicalIdentity=p=>{
 const doi=String(p.doi||'').trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i,'').toLowerCase();
 const pmid=String(p.pmid||'').trim();
 if(/^10\.\d{4,9}\/\S+$/.test(doi))return 'doi:'+doi;
 return /^[1-9]\d{0,8}$/.test(pmid)?'pmid:'+pmid:'';
};
// A derivative requires the underlying publicly licensed author abstract.
const translatedAbstractLicenses=new Set([
 'https://creativecommons.org/licenses/by/4.0/',
 'https://creativecommons.org/publicdomain/zero/1.0/'
]);
const canReadAbstractZh=p=>p.abstractOriginalOnly!==true&&translatedAbstractLicenses.has(p.licenseUrl)&&
 Array.isArray(p.authors)&&p.authors.some(x=>typeof x==='string'&&x.trim())&&
 typeof p.abstract==='string'&&p.abstract.length<=9000&&!!p.abstract.trim()&&
 typeof p.abstractRights==='string'&&!!p.abstractRights.trim();
// This compact dictionary is shipped by the backend with each feed revision.
// One longest-phrase match serves archive, device-only and online-search records.
const termEntries=Object.entries({...feed.pharmaTerms,...{"ischemia reperfusion":"缺血再灌注|缺血/再灌注|缺血-再灌注","myocardial ischemia":"心肌缺血","acid ceramidase":"酸性神经酰胺酶","reporter protein":"报告蛋白","reporter signal":"报告信号","luciferase":"荧光素酶","sphingosine kinase":"鞘氨醇激酶","myeloid infiltration":"髓系细胞浸润","lipopolysaccharide":"脂多糖","nitric oxide":"一氧化氮","molecularly imprinted polymer":"分子印迹聚合物","conditioned medium":"条件培养基","anti inflammatory activity":"抗炎活性|抗炎作用","transcriptomic analysis":"转录组分析|转录组学分析","controlled release":"控释|控制释放|受控释放","oral bioavailability":"口服生物利用度|经口生物利用度","reporter gene":"报告基因","ejection fraction":"射血分数","tail vein":"尾静脉","intravenous administration":"静脉给药|静脉注射","hydrogel":"水凝胶","drug release":"药物释放|释药","molecular docking":"分子对接","drug carrier":"药物载体|载药载体","liposome":"脂质体","poor water solubility":"水溶性差|水溶性较差|水溶性低|水溶性不佳","blood circulation":"血液循环|血循环","cell viability":"细胞活力|细胞存活率|细胞活性"}}).filter(([en,zh])=>/^[a-z -]+$/.test(en)&&typeof zh==='string'&&zh);
termEntries.sort(([a],[b])=>b.length-a.length);
const termPattern=termEntries.length?new RegExp('(?<![a-z0-9])(?:'+termEntries.map(([en],i)=>
 '(?<T'+i+'>'+en.replace(/[ -]+/g,'[-\\s]+')+(en.endsWith('s')?'':'s?')+')').join('|')+')(?![a-z0-9])','gi'):null;
const flat=s=>s.normalize('NFKC').replace(/[‐‑–−]/g,'-');
function termHits(src){
 if(!termPattern)return [];
 return Array.from(flat(src).matchAll(termPattern),match=>{
  const idx=Number(Object.keys(match.groups).find(k=>match.groups[k]!==undefined).slice(1));
  return {index:match.index,word:match[0],choices:termEntries[idx][1].split('|')};
 });
}
function domainIssue(source,target){
 if(!source||!target)return '';
 const en=flat(source),zh=flat(target).replace(/\s+/g,'').toLowerCase();
 for(const hit of termHits(en)){
  if(!hit.choices.some(c=>zh.includes(flat(c).toLowerCase())))return '术语待重译 · '+hit.word;
 }
 if(/根塔米琴|阿莫西西林|硅气|多子珠|机车|万科霉素|药物交付|口服微生素/.test(zh))return '疑似术语误译';
 for(const [a,b] of [[/\bdeliver(?:y|ies|ing|ed)\b/i,/交付|交货|快递|送货|外卖/],[/\bnovel\b/i,/小说/],
  [/\bpatch(?:es)?\b/i,/补丁/],[/\bscaffolds?\b/i,/脚手架/],[/\bmicrofluidics?\b/i,/微氟|微软流体/],
  [/\bsurfactants?\b/i,/冲浪剂/],[/\blipids?\b/i,/利皮德/],[/\bengineered\b/i,/工程师/]]){
  if(a.test(en)&&b.test(zh))return '疑似跨领域误译';
 }
 if(/\btranslational\b/i.test(en)&&!/post[- ]?|co[- ]|protein |ribosom\w* /i.test(en)&&zh.includes('翻译'))return '请留意转化医学术语';
 return '';
}
// One directory for article cards, watched journals, local additions and live search.
const metricKey=s=>String(s||'').toUpperCase().replace(/[-\s]/g,'');
const metricName=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const hasMetric=j=>!!j&&safe(j.url).startsWith('https://')&&Number.isFinite(j.value)&&j.value>=0&&j.value<1000&&Number.isInteger(j.year)&&j.year>=1990&&j.year<new Date().getUTCFullYear();
const directoryByCode=new Map(),directoryByName=new Map();
function addMetricKey(map,key,m){
 if(key)map.set(key,map.has(key)&&map.get(key)!==m?null:m);
}
for(const row of feed.metricIndex||[]){
 if(!hasMetric(row))continue;
 for(const key of [row.issn,...(row.aliases||[])])addMetricKey(directoryByCode,metricKey(key),row);
 addMetricKey(directoryByName,metricName(row.journal),row);
}
for(const row of feed.catalog?.journals||[]){
 const m=directoryByCode.get(metricKey(row.issn));
 if(m)for(const name of [row.name,row.abbr])addMetricKey(directoryByName,metricName(name),m);
}
function findMetric(p){
 const keys=(p.issns?.length?p.issns:p.journalIssns||[]).map(metricKey).filter(Boolean);
 const name=directoryByName.get(metricName(p.journal));
 if(!keys.length)return name?.checkStatus==='reference'?null:name||null;
 const found=new Set(keys.filter(k=>directoryByCode.has(k)).map(k=>directoryByCode.get(k)));
 const m=found.values().next().value;
 return found.size===1&&m&&(!name||name===m)?m:null;
}
// A new journal outside the local archive can be resolved without sending any
// DOI, keyword or reading history to the table provider. Require the exact
// same CSV checksum and data year that the scheduled build validated.
let annualDirectory=null,annualRetryAt=0;
function resolveNewJournals(){
 const info=feed.annualCheck;
 if(!info||!Number.isInteger(info.year)||!/^[a-f0-9]{64}$/.test(info.digest)||!globalThis.crypto?.subtle||
    Date.now()<annualRetryAt||!papers.some(p=>(p.remote||p.quick)&&!hasMetric(p.jif)&&p.issns?.length))return;
 if(annualDirectory)return;
 annualDirectory=loadAnnualIndex(info).catch(()=>{annualDirectory=null;annualRetryAt=Date.now()+60000});
}
async function loadAnnualIndex({year,digest}){
 const path='中科院分区表及JCR原始数据文件/JCR'+year+'-UTF8.csv';
 const url='https://raw.githubusercontent.com/hitfyd/ShowJCR/master/'+path;
 const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(35000)});
 if(!response.ok)return Promise.reject(Error('年度指标表暂不可用'));
 const data=await response.arrayBuffer();
 if(data.byteLength>9000000)throw Error('表格大小异常');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==digest)throw Error('年度表版本变更');
 const lines=new TextDecoder().decode(data).split(/\r?\n/);
 if(!lines.shift().startsWith('Journal,ISSN,EISSN,Web of Science,IF('+year+'),'))throw Error('指标字段变更');
 const valid=key=>/^\d{7}[\dX]$/.test(key)&&[...key].reduce((s,c,i)=>s+(8-i)*(c==='X'?10:+c),0)%11===0;
 const extra=new Map(),names=new Map(),web='https://github.com/hitfyd/ShowJCR/blob/master/'+path;
 const column=/^("(?:[^"]|"")*"|[^,]*),([^,]*),([^,]*),("(?:[^"]|"")*"|[^,]*),(\d{1,3}(?:\.\d)?),/;
 for(const line of lines){
  const row=column.exec(line);if(!row)continue;
  const ids=[...new Set([row[2],row[3]].map(metricKey).filter(valid))];
  if(!ids.length||ids.some(k=>directoryByCode.has(k)))continue;
  const j={issn:ids[0].slice(0,4)+'-'+ids[0].slice(4),source:'ShowJCR 年度参考表',year,value:Number(row[5]),checkStatus:'reference',url:web};
  for(const code of ids)addMetricKey(extra,code,j);
  addMetricKey(names,metricName(row[1].replace(/^"|"$/g,'').replaceAll('""','"')),j);
 }
 for(const [key,m] of extra)directoryByCode.set(key,m);
 for(const [key,m] of names)if(!directoryByName.has(key))directoryByName.set(key,m);
 let changed=false;
 for(const p of papers)if((p.remote||p.quick)&&!hasMetric(p.jif)){
  const j=findMetric(p);
  if(j){p.jif=j;changed=true}
 }
 if(changed){
  journalBook.refresh();
  if(view!=='journals')refresh(false,true);
  $('#criteria')?.dirtyUpdate();
 }
}
function metricPass(p,state){
 const known=hasMetric(p.jif),scope=state.jifMode;
 if(scope==='missing')return !known;
 if(!known)return scope==='keep'||(!scope&&!state.minJif);
 if(scope==='publisher'&&p.jif.checkStatus==='reference')return false;
 return !state.minJif||p.jif.value>=Number(state.minJif);
}
function preparePaper(raw){
 if(raw.quick||raw.remote)raw={...raw,jif:findMetric(raw)};
 const identity=canonicalIdentity(raw),found=Object.prototype.hasOwnProperty.call(readingReview,identity)?readingReview[identity]:null;
 const extra=feed.assistedTitles?.[raw.id];
 const assisted=extra&&extra.original===raw.title&&typeof extra.zh==='string'&&!domainIssue(raw.title,extra.zh)?extra.zh:'';
 const mismatch=typeof raw.titleZh==='string'?domainIssue(raw.title,raw.titleZh):'';
 const titleChecked=Boolean(found&&found.original===String(raw.title||'').trim());
 const titleHold=initialTitleReview.has(identity)&&!titleChecked, abstractHold=abstractReviewHold.has(identity);
 // Never trust upstream fields that claim a translation is reviewed. Only the
 // local, exact evidence must match the normalized identity and permitted current author abstract.
 const checked=Object.prototype.hasOwnProperty.call(abstractReadingReview,identity)?abstractReadingReview[identity]:null;
 const reviewAbstract=checked&&canReadAbstractZh(raw)&&checked.abstract===raw.abstract?checked.zh:'';
 return {...raw,titleZhIssue:mismatch||raw.titleZhIssue,titleChecked,titleHold,abstractHold,reviewAbstract,assisted:titleChecked||titleHold?'':assisted,
  reviewTitle:titleChecked?found.zh:'',
  unreadTitle:titleChecked||titleHold||mismatch||raw.titleZhIssue||feed.titleAudit&&!raw.titleRulePass?'':String(raw.titleZh||''),
  unreadAbstract:!abstractHold&&canReadAbstractZh(raw)&&typeof raw.abstractZh==='string'&&!domainIssue(raw.abstract,raw.abstractZh)&&/\p{Script=Han}/u.test(raw.abstractZh)?raw.abstractZh.trim():'',
  titleZh:'',abstractZh:'',titleMachine:false,abstractMachine:false};
}
const papers=feed.papers.map(preparePaper);
const paperIndex=new WeakMap(papers.map((p,i)=>[p,i]));
const key='umbrella-v1:'+location.pathname.replace(/index\.html$/,'');
let memoryOnly=false,prefs={};
try {prefs=JSON.parse(localStorage.getItem(key))||{};if(typeof prefs!=='object')prefs={};localStorage.setItem(key,JSON.stringify(prefs))}catch{memoryOnly=true}
const ids=x=>new Set(Array.isArray(x)?x.filter(v=>typeof v==='string'):[]);
const saved=ids(prefs.saved), read=ids(prefs.read), opened=new Set(), original=new Set();
const monthOf=d=>d?.slice(0,7), date=p=>p[mode]||'';
const today=new Date(Date.now()+28800000).toISOString().slice(0,10);
const groups=x=>[...new Set(x.filter(Boolean))];
const formatTime=x=>x&&!Number.isNaN(Date.parse(x))?new Date(Date.parse(x)+28800000).toISOString().slice(0,16).replace('T',' '):'暂无';
const distinct=x=>[...new Map((x||[]).filter(x=>safe(x.url)).map(r=>[safe(r.url),r])).values()];
const RELATED_ONLY=new Set(['仅核关联','转述','未判定']);
const verifiedReports=p=>distinct(p.reports).filter(r=>!RELATED_ONLY.has(r.kind));
const reportCount=p=>new Set(verifiedReports(p).map(r=>r.originKey?'story:'+r.originKey:'url:'+safe(r.url))).size;


function keyForPrivateAbstract(p){
 const d=String(p.doi||'').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').toLowerCase();
 return /^10\.\d{4,9}\/\S{1,240}$/.test(d)?d:'';
}

function privateSource(value){
 const link=safe(value);
 if(!link||link.length>1400||!link.startsWith('https://'))return '';
 const url=new URL(link);
 if([...url.searchParams.keys()].some(k=>/^(?:access_?token|auth(?:orization)?|session(?:id)?|sid|token|apikey|api_key|secret|pass(?:word)?|signature|sig|cookie|email|user(?:id)?)$/i.test(k)))return '';
 return url.href;
}
const privateKey='umbrella-private-abstracts-v1:'+location.pathname.replace(/index\.html$/,'');
const privateAbstracts=new Map();
let privateVolatile=false;
try{
 const serial=JSON.parse(localStorage.getItem(privateKey)||'[]');
 if(Array.isArray(serial))for(const item of serial){
  if(!Array.isArray(item)||item.length!==2)continue;
  const [storedKey,record]=item,source=privateSource(record?.source);
  if(source&&typeof record.text==='string'&&record.text.trim()&&record.text.length<=9000&&keyForPrivateAbstract({doi:storedKey})===storedKey){
   privateAbstracts.set(storedKey,{source,text:record.text});
  }
 }
}catch{privateVolatile=true}
function persistPrivate(){
 try{
  if(privateAbstracts.size) localStorage.setItem(privateKey,JSON.stringify([...privateAbstracts]));
  else localStorage.removeItem(privateKey);
  privateVolatile=false;
 }catch{privateVolatile=true}
}
const hasAuthorAbstract=p=>typeof p.abstract==='string'&&!!p.abstract.trim();
function abstractStatus(p){
 return hasAuthorAbstract(p)?(p.abstractOriginalOnly===true?'原摘要':'有作者摘要'):privateAbstracts.has(keyForPrivateAbstract(p))?'本机摘要':p.abstractUrl&&canLookUp(p)?'查摘要':'';
}
function localPasteButton(p){
 return keyForPrivateAbstract(p)?'<button type="button" class="plainBtn pasteAbstract" data-action="pasteAbstract">粘贴作者摘要（仅本机）</button>':'';
}
function editPrivateAbstract(j){
 const p=papers[j],key=keyForPrivateAbstract(p);
 if(!key||hasAuthorAbstract(p))return;
 const cached=privateAbstracts.get(key),home=privateSource(p.abstractUrl)||privateSource(p.url)||'';
 openPanel('粘贴作者摘要（仅本机）',`<p>请只粘贴你有权保存的作者摘要。不要粘贴登录后的敏感链接。中文模式会在本机尝试翻译，文本不会上传、同步或随备份导出。</p>
 <form id="privateForm">
  <label>来源链接（HTTPS）<input id="privateSource" name="source" type="url" value="${h(cached?.source||home)}" maxlength="1400" required></label>
  <label>作者摘要（纯文本）<textarea id="privateText" name="text" rows="7" maxlength="9000" required>${h(cached?.text||'')}</textarea></label>
  <p class="credit">${privateVolatile?'当前存储不可用，只能保留在本次页面中。关闭或刷新会丢失。':'按 DOI 存在当前浏览器、当前站点地址。清除浏览器数据会移除。'}</p>
  <p id="privateError" role="alert" hidden></p>
  <div class="btns"><button type="button" class="boxbtn" data-action="close">取消</button><button type="submit" class="boxbtn primary">保存到本机</button></div>
 </form>`);
 const form=$('#privateForm');
 form.onsubmit=e=>{
  e.preventDefault();
  const url=privateSource(form.source.value.trim()),value=form.text.value.trim();
  if(!url||!value||value.length>9000){
   const error=$('#privateError');error.hidden=false;error.textContent=!url?'请填不带登录信息的 HTTPS 来源链接。':'请输入不超过 9000 字的纯文本。';
   (!url?form.source:form.text).focus();return;
  }
  privateAbstracts.set(key,{source:url,text:value.trim()});persistPrivate();
  endLookup(j);closePanel();refreshPrivateLead(j);translateHere(j);tell(privateVolatile?'已在本次页面中保留，刷新后会丢失':'已保存到本机');
 };
 $('#privateText').focus();
}

function deletePrivateAbstract(j){
 const key=keyForPrivateAbstract(papers[j]);
 if(!privateAbstracts.has(key))return;
 openPanel('删除本机摘要',`<p>只删除这篇论文的本机摘要，不影响作者原文、浏览记录或收藏。</p><div class="btns"><button class="boxbtn" data-action="close">取消</button><button type="button" class="boxbtn primary" id="privateDelete">删除本机摘要</button></div>`);
 $('#privateDelete').onclick=()=>{
  privateAbstracts.delete(key);persistPrivate(key);
  endLookup(j);closePanel();refreshPrivateLead(j);translateHere(j);tell(privateVolatile?'已从当前页面移除；此浏览器未确认可更新本机存储':'已删除本机摘要');
 };
}

function refreshPrivateLead(j){
 const el=main.querySelector(`[data-i="${j}"]`),summary=el?.querySelector('.summaryMark');
 if(summary){
  const status=abstractStatus(papers[j]);summary.hidden=!status;summary.textContent=status;
 }
 if(opened.has(j)&&el)el.querySelector('.detail').innerHTML=detail(papers[j],j);
 el?.querySelector('.open')?.focus({preventScroll:true});
}

const clean=()=>({mine:false,since:false,folder:'',journalLabel:'',issn:'',followedJournals:false,minJif:'',jifMode:'',kind:'',archiveOnly:false,localOnly:false,newsOnly:false,phrase:'',search:'',date:'',topics:[],journals:[],discovery:[],keyword:'',unread:false,reported:false,oa:false,direct:false,abstractOnly:false});
let online=null;
const datesPerPage=7;
let datePages=[];
let mode=prefs.basis==='firstSeen'?'firstSeen':'date',view='all',f=clean(),month='',page=1,matching=[],rows=[],auto=prefs.auto!==false;
if(typeof prefs.titleDisplay!=='string')prefs.titleDisplay='zh';
if(feed.titleAudit&&typeof prefs.unreviewedMT!=='boolean')prefs.unreviewedMT=true;
function applyReadingState(p){
 p.titleZh=p.reviewTitle||(!p.titleHold&&prefs.unreviewedMT===true?p.assisted||p.unreadTitle:'');
 p.abstractZh=p.reviewAbstract||p.unreadAbstract;
 p.titleMachine=!!p.titleZh&&!p.titleChecked;
 p.abstractMachine=!!p.abstractZh&&!p.reviewAbstract;
}
papers.forEach(applyReadingState);
const title=p=>auto&&p.titleZh?p.titleZh:p.title;
const bilingual=()=>auto&&prefs.titleDisplay!=='zh';
$('#titleDisplay').addEventListener('change',e=>{
 const choice=e.target.value;
 auto=choice!=='en';prefs.titleDisplay=choice;original.clear();
 if(auto){
  prefs.unreviewedMT=true;papers.forEach(applyReadingState);searchCache=new WeakMap();
  checkTranslator();
  for(const j of opened)translateHere(j);
 }
 persist();refresh(false,true);
});
const chinese=s=>/[\u3400-\u9fff]{3}/u.test(s||"");
$('#toolsHome').append($('#calendar'));
$('#sample').hidden=feed.mode!=='seed';
const siteURL='https://coffee401.github.io/PharmTrace/';
const missed=feed.sources.filter(s=>['PubMed','Crossref'].includes(s.name)&&s.status!=='ok');
const bad=missed.length>0;
$('#healthMark').toggleAttribute('data-bad',bad);
const lastIngestDay=papers.reduce((last,p)=>p.firstSeen>last?p.firstSeen:last,'');

// Manually discovered metadata stays in this browser until the archive catches up.
const quickKey=key+':quick-v1';
const workflowURL='https://github.com/coffee401/PharmTrace/actions/workflows/umbrella.yml';
let checking=false, lastCheck=null, quickPersisted=true, checkStarted=0;
function addFinds(items,stamp){
 const byDoi=new Map(),byPmid=new Map();
 for(const p of papers){
  if(p.doi)byDoi.set(p.doi.toLowerCase(),p);
  if(p.pmid)byPmid.set(String(p.pmid),p);
 }
 const found=[];
 for(const item of items){
  if(!item||typeof item.title!=='string'||!item.title.trim()||typeof item.journal!=='string'||!item.journal.trim())continue;
  const firstSeenAt=stamp||item.firstSeenAt;
  if(!strictInstant(firstSeenAt)||!/^\d{4}(-\d{2}){0,2}$/.test(item.date)||!Number.isFinite(Date.parse(item.date)))continue;
  const doi=/^10\.\d{4,9}\/[^\s"<>\\?#]{1,240}$/i.test(item.doi)?item.doi.toLowerCase():'';
  const pmid=/^[1-9]\d{0,8}$/.test(item.pmid)?String(item.pmid):'';
  if(!doi&&!pmid)continue;
  const id=doi?'doi:'+doi:'pmid:'+pmid;
  const existing=byDoi.get(doi)||byPmid.get(pmid);
  if(existing){
   if(stamp&&existing.remote){existing.remote=false;existing.quick=true;existing.firstSeenAt=stamp;existing.firstSeen=formatTime(stamp).slice(0,10);found.push(existing.id)}
   if(saved.has(id))saved.add(existing.id);
   if(read.has(id))read.add(existing.id);
   continue;
  }
  const list=a=>Array.isArray(a)?a.filter(x=>typeof x==='string'):[];
  const url=doi?'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'):'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/';
  const sources=(Array.isArray(item.sources)?item.sources:[]).filter(s=>s&&['PubMed','Crossref'].includes(s.name)&&safe(s.url)).map(s=>({name:s.name,url:s.url}));
  const row={id,doi,pmid,url,sources,discovery:sources.map(s=>s.name),quick:!item.remote,remote:!!item.remote,
   title:item.title,journal:item.journal,authors:list(item.authors),date:item.date,dateType:item.dateType||'出版日期',
   firstSeenAt,firstSeen:formatTime(firstSeenAt).slice(0,10),topics:list(item.topics),topicOrigin:item.topicOrigin==='核心期刊'?'核心期刊':'',issns:list(item.issns),
   type:item.type||'',language:item.language||'',scope:item.scope||'观察',scopeReason:item.scopeReason||'手动查新仅依据题录匹配，建议到原文核对研究范围。',
   oaUrl:safe(item.oaUrl),reports:[],abstract:'',abstractUrl:pmid&&item.abstractUrl?'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/':'',note:''};
  const p=preparePaper(row);
  applyReadingState(p);
  paperIndex.set(p,papers.length);papers.push(p);found.push(id);
  if(doi)byDoi.set(doi,p);
  if(pmid)byPmid.set(pmid,p);
 }
 return found;
}
function saveFinds(){
 try{
  const rows=papers.filter(p=>p.quick||p.remote&&saved.has(p.id)).map(p=>({...p,titleZh:'',abstractZh:''}));
  if(rows.length)localStorage.setItem(quickKey,JSON.stringify(rows));
  else localStorage.removeItem(quickKey);
  quickPersisted=true;
 }catch{quickPersisted=false}
}
try{
 const recent=JSON.parse(localStorage.getItem(quickKey)||'[]');
 if(Array.isArray(recent)&&recent.length){
  const restored=addFinds(recent);
  if(restored.length!==recent.length){saveFinds();persist()}
 }
}catch{quickPersisted=false}

const D=window.UmbrellaDiscovery;
let followed=D.compile(prefs.follows);
const journalBook=window.UmbrellaJournals.create({
 root:$('#journalDirectory'),papers:()=>papers.filter(p=>!p.remote||saved.has(p.id)),catalog:feed.catalog?.journals||[],
 followed:prefs.followedJournals,jif:p=>jif(p),findMetric,
 onChange(keys){prefs.followedJournals=keys;persist()},
 onOpen(names,name,meta){
  if(meta.empty){selectJournal(names,name);f.issn=meta.issn;$('#queryOptions').hidden=false;search.focus();tell('点击「联网查本刊」查找历史论文');return}
  selectJournal(names,name,meta.allFollowed);
 }
});
function selectJournal(names,name,allFollowed=false){
 leaveDirectory();endSearch();f=clean();mode='date';search.value='';month='';setGranularity('daily');
 if(allFollowed)f.followedJournals=true;
 else{
  f.journals=names;f.journalLabel=name;
  const p=papers.find(x=>names.includes(x.journal));
  f.issn=(p?.journalIssns||p?.issns||[])[0]||'';
 }
 refresh();window.scrollTo(0,0);
}
function leaveDirectory(){
 view='all';$('#readingPage').hidden=false;$('#journalDirectory').hidden=true;
}
function navigateTo(next){
 if(next==='journals'){
  endSearch();view=next;$('#readingPage').hidden=true;journalBook.show();
  $$('nav [data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
  window.scrollTo(0,0);return;
 }
 if(next===view&&!online&&next==='all'&&!f.journalLabel&&!f.followedJournals){actions.top();return}
 leaveDirectory();view=next;endSearch();search.value='';f=clean();month='';setGranularity('daily');
 if(view==='all'&&prefs.mine&&hasSubscriptions())f.mine=true;
 mode=prefs.basis==='firstSeen'?'firstSeen':'date';refresh();window.scrollTo(0,0);
}
let labs=(Array.isArray(prefs.labFollows)?prefs.labFollows:[]).map(D.lab).filter(Boolean);
const labPages=new Map(),labIds=new Set();
function hasSubscriptions(){return followed.active||!!prefs.followedJournals?.length||labs.length>0}
function updateLabs(){
 // Each visit reads the most recent PubMed page for every personal query.
 // The PubMed client serializes requests. Avoid saving unsaved papers or author searches to the public index.
 for(const [q,state] of labPages)if(!labs.some(x=>x.query===q)){state.controller.abort();labPages.delete(q)}
 labIds.clear();
 for(const lab of labs){
  if(labPages.has(lab.query)){for(const id of labPages.get(lab.query).ids)labIds.add(id);continue}
  const state={controller:new AbortController(),ids:new Set(),from:'',to:today,busy:true};
  labPages.set(lab.query,state);
  state.page=window.searchUmbrellaPubMed({query:lab.query,to:today,signal:state.controller.signal}).then(result=>{
   if(state.controller.signal.aborted)return;
   collectSearch(state,result.items,'PubMed');
   for(const id of state.ids)labIds.add(id);
   state.warning=!!result.warning;
   return result;
  }).catch(()=>{state.failed=true}).finally(()=>{
   state.busy=false;
   if(!state.controller.signal.aborted&&!online&&view==='all'&&f.mine)refresh(false,true);
  });
 }
}
function labLinks(){
 const buttons=labs.map((lab,i)=>{
  const state=labPages.get(lab.query);
  const note=state?.busy?' · 更新中':state?.failed?' · 重试':state?.warning?' · 见提示':'';
  return `<button type="button" data-lab="${i}" title="查历年论文 · ${h(lab.name)}">${h(lab.name)}${note} ↗</button>`;
 });
 return `<div class="labLinks"><strong>课题组</strong>${buttons.join('')}<small>每组自动查询最新 50 条，点组名查历年论文</small></div>`;
}
function openLab(lab){
 if(!lab)return;
 leaveDirectory();search.value='';
 $('#yearFrom').value='';$('#yearTo').value='';
 startSearch(lab);
}
function backFromLab(mine=true){
 $('#yearFrom').value='';$('#yearTo').value='';
 endSearch();f=clean();search.value='';f.mine=mine&&hasSubscriptions();prefs.mine=f.mine;
 mode=prefs.basis==='firstSeen'?'firstSeen':'date';month='';setGranularity('daily');
 persist();refresh(true);
}
function editFollows(prefill=false,mine=false){
 D.edit({openPanel,closePanel,labs,rules:prefs.follows,query:prefill?search.value.trim():'',
  save(rules,nextLabs){
   if(JSON.stringify(labs)!==JSON.stringify(nextLabs)){
    labs=nextLabs;
    prefs.labFollows=labs.map(({name,authors,affiliation})=>({name,authors,affiliation}));
    updateLabs();
    if(labs.length||online?.lab){
     leaveDirectory();endSearch();f=clean();search.value='';month='';setGranularity('daily');mine=true;
    }
   }
   prefs.follows=rules;followed=D.compile(rules);
   if(mine&&hasSubscriptions())f.mine=true;
   if(!hasSubscriptions())f.mine=false;
   if(view==='all'&&!online)prefs.mine=f.mine;
   persist();refresh(true);tell('已保存关注条件');
  }});
}
function chooseShelf(shelf){
 if(online?.lab&&shelf!=='unread'){backFromLab(shelf==='mine');return}
 if(shelf==='mine'&&!hasSubscriptions()){editFollows(false,true);return}
 if(shelf==='all'){f.mine=false;f.unread=false;f.since=false;f.followedJournals=false}
 else f[shelf]=!f[shelf];
 if(view==='all'&&!online)prefs.mine=f.mine;
 persist();refresh(true);
}
// Use the snapshot timestamp as a watermark. A publication found before a visit
// but published in a later build should still appear on the reader's return.
const snapshot=Date.parse(feed.generatedAt);
let cutoff=Number(prefs.previousSnapshot)||0;
if(Number.isFinite(snapshot)&&snapshot>(Number(prefs.lastSnapshot)||0)){
 cutoff=Number(prefs.lastSnapshot)||0;
 prefs.previousSnapshot=cutoff;prefs.lastSnapshot=snapshot;persist();
}
const sinceLast=p=>!!cutoff&&!p.remote&&!p.quick&&(p.firstSeenAt?Date.parse(p.firstSeenAt)>cutoff:p.firstSeen>formatTime(new Date(cutoff).toISOString()).slice(0,10));
let lastPaper=papers.find(p=>p.id===prefs.lastPaper);
function paintShelves(){
 const directory=view==='journals';
 $('#readingPage').hidden=directory;$('#journalDirectory').hidden=!directory;
 pressed('[data-shelf=all]',!f.mine&&!f.unread&&!f.since&&!f.followedJournals);
 pressed('[data-shelf=mine]',f.mine);pressed('[data-shelf=unread]',f.unread);
 $('#followQuery').hidden=!f.search;
 $('#globalSubmit').hidden=view==='saved';
 if(view==='saved')$('#queryOptions').hidden=true;
 placeholder();
 $('#globalSubmit').textContent=online?.lab?'更新本组':f.journalLabel?'联网查本刊':'联网搜索';
 $('#netHint').textContent=online?.lab?'仅向 PubMed 查询本组，输入新检索词将退出本组。':f.journalLabel?'回车将期刊和检索词发送至 PubMed 和 Crossref。':'键入即筛选，回车发送至 PubMed 和 Crossref。';
 const el=$('#returnRow'),bits=[];
 if(view==='all'&&!online&&f.mine&&labs.length)bits.push(labLinks());
 if(view==='all'&&!online&&!f.date&&!f.search&&!f.journalLabel&&!weekly){
  if(cutoff&&cutoff<snapshot){
   const n=matching.filter(sinceLast).length;
   if(n||f.since)bits.push(`<button data-shelf="since" aria-pressed="${f.since}" title="上次打开的数据更新于 ${h(formatTime(new Date(cutoff).toISOString()))}，包含延迟发现的论文">上次浏览后新增 ${n} 篇 ${ico('next')}</button>`);
  }
  if(lastPaper&&rows.includes(lastPaper))bits.push(`<button data-action="resume" title="${h(title(lastPaper))}">继续上次阅读 <span>${h(title(lastPaper))}</span></button>`);
 }
 if(view==='saved'){
  const folders=groups(papers.filter(p=>saved.has(p.id)).map(p=>noteFor(p).folder));
  if(folders.length)bits.push(`<label>文件夹 <select id="libraryFolder"><option value="">全部收藏</option>${folders.map(name=>`<option ${f.folder===name?'selected':''}>${h(name)}</option>`).join('')}</select></label>`);
  if(saved.size)bits.push('<button data-action="bibtex">导出 BibTeX</button>');
 }
 el.innerHTML=bits.join('');el.hidden=!bits.length;
 if($('#libraryFolder'))$('#libraryFolder').onchange=e=>{f.folder=e.target.value;refresh(true)};
}
function resumeReading(){
 const idx=rows.indexOf(lastPaper);
 if(idx<0)return;
 const targetPage=pageForIndex(idx);
 if(page!==targetPage){page=targetPage;draw();syncTail();scheduleTranslations()}
 const article=main.querySelector('[data-i="'+paperIndex.get(lastPaper)+'"]');
 if(article){
  const group=article.closest('.dayGroup');
  if(group.classList.contains('isFolded'))toggleDay(group.querySelector('.dayToggle'));
  article.focus({preventScroll:true});article.scrollIntoView({block:'start',behavior:'instant'});
 }
}
function noteFor(p){
 const entry=prefs.library?.[p.id];
 return {folder:typeof entry?.folder==='string'?entry.folder.slice(0,64):'',note:typeof entry?.note==='string'?entry.note.slice(0,4000):''};
}
function editNote(j){
 const p=papers[j],entry=noteFor(p);
 const folders=groups(papers.filter(q=>saved.has(q.id)).map(q=>noteFor(q).folder));
 openPanel('整理收藏',`<form id="editNote"><strong>${h(title(p))}</strong>
 <label>文件夹<input id="noteFolder" list="folders" maxlength="64" placeholder="例如　开题报告" value="${h(entry.folder)}"></label>
 <datalist id="folders">${folders.map(name=>`<option value="${h(name)}"></option>`).join('')}</datalist>
 <label>阅读笔记<textarea id="noteText" rows="5" maxlength="4000" placeholder="值得关注的方法、结论或疑问">${h(entry.note)}</textarea></label>
 <p>保存在当前浏览器，可随收藏一起导出备份。</p><div class="btns"><button type="button" data-action="close" class="boxbtn">取消</button><button class="boxbtn primary" type="submit">保存到收藏</button></div></form>`);
 $('#editNote').onsubmit=e=>{
  e.preventDefault();
  const folder=$('#noteFolder').value.trim(),note=$('#noteText').value.trim();
  if(!prefs.library||typeof prefs.library!=='object'||Array.isArray(prefs.library))prefs.library={};
  prefs.library[p.id]={folder,note};saved.add(p.id);if(p.remote)saveFinds();
  if(f.folder)f.folder=folder;
  persist();closePanel();refresh(false,true);tell('已保存到收藏');
 };
}
function bibtex(){
 const escapeBib=v=>String(v).replace(/\\/g,' ').replace(/([{}#%&_$])/g,'\\$1').replace(/\s+/g,' ');
 const data=rows.map((p,i)=>{
  const fields={title:p.title,author:p.authors.join(' and '),journal:p.journal,year:p.date?.slice(0,4),doi:p.doi,url:safe(p.url)};
  return '@article{umbrella'+(i+1)+',\n'+Object.entries(fields).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+escapeBib(v)+'}').join(',\n')+'\n}';
 });
 if(data.length)saveFile('Umbrella-'+today+'.bib',data.join('\n\n'),'application/x-bibtex');
 else tell('当前没有可以导出的论文');
}
function releaseNotes(){
 openPanel('安布雷拉 v2.1.5',`<section class="notes"><strong>2026 年 12 月 20 日　·　六角银翼 U 徽标</strong>
 <p>安布雷拉采用六角几何徽标，红色折面下方的银色 U 取自 Umbrella 的首字母。浏览器标签页、书签和手机主屏幕统一采用这枚图标。</p>
 <h3>v2.1.1 · 期刊与课题组追踪</h3>
 <h3>按影响因子筛选</h3><p>自动匹配纸本和电子 ISSN。官网数据优先，年度汇编标「参考」。可保留或单看缺值，也能在期刊页按 JIF 排序。</p>
 <h3>自动补译摘要</h3><p>展开时在本机分段补译。备用语言包分块下载并自动重试，首次约 57 MB，数字或术语存疑时在原处提示。</p>
 <h3>追踪课题组</h3><p>「我的关注」旁点 ＋ 添加课题组。按作者或 ORCID 自动查询 PubMed，每组先看最新 50 条，点组名可按年份回查。机构按整篇匹配，可能有同名或遗漏。</p>
 <h3>v2.0.0 · 阅读与追踪</h3>
 <h3>打开就读</h3><p>首页按发表日期排列，切换「最近更新」可以发现较早发表、最近才查到的论文。下次有新数据时，可查看上次浏览后新增的论文，或回到上次展开的位置。</p>
 <h3>按日、周、月、年阅读</h3><p>按日连续浏览。周回顾可点选一天，补看未读和综述。月回顾按期刊或研究方向筛选。年回顾可以点月份看月回顾，或点「查其他年份」按发表年份联网检索。统计只反映当前范围。</p>
 <h3>关注期刊和课题</h3><p>从「期刊」按刊名、简称或 ISSN 找期刊，点刊名看时间线。通过「我的关注」旁的 ＋ 添加关键词、研究方向、研究对象和给药途径。匹配范围为当前和后续更新的站内文献。</p>
 <h3>阅读与整理</h3><p>展开论文查看原题、作者摘要与可用译文。点击「整理收藏」保存文件夹和笔记。收藏可按文件夹导出 RIS 或 BibTeX。关注、收藏和笔记保存在当前浏览器，换设备前请导出备份。</p>
 <h3>自动更新与翻译</h3><p>每天北京时间 05:17、16:17 计划检索并翻译，00:37、11:37 继续补译。最多四组并行，优先新论文。用可用摘要中的明确线索辅助辨义，自动检查术语、缩写和数值。机器翻译仍可能有误，可随时对照英文。</p>
 <p>计划任务可能排队。点击首页更新时间查看最近一次执行结果。</p></section>`);
}

if(prefs.mine&&hasSubscriptions())f.mine=true;
function manualNotice(){
 scopeLive();
 const target=$('#manualStatus');
 const n=papers.filter(p=>p.quick).length;
 target.hidden=!checking&&!lastCheck&&(quickPersisted||!n);
 if(checking){
  target.textContent='正在查询 PubMed 和 Crossref，原有论文仍可阅读…';
  return;
 }
 let note='';
 if(lastCheck){
  const {sources,ids,time,day}=lastCheck;
  const failed=sources.every(s=>s.status==='error');
  const limited=sources.some(s=>s.status!=='ok');
  note=failed?'暂时无法连接数据库，已保留原有论文。':
    (ids.length?`本次新增 ${ids.length} 篇`:'本次查询未发现新增')+(limited?' · 部分结果未取完':'');
  note=`<span>${h(day||time.slice(11))}　${h(note)}</span>`;
 }
 target.innerHTML=note+(n?`<button type="button" data-action="quickView">查看补充论文</button>`:'')+
  (n&&!quickPersisted?'<span>浏览器存储不可用，刷新后本次补充将丢失。</span>':'')+
  '<button type="button" data-action="quickInfo">更新详情</button><button type="button" data-action="dismissStatus" aria-label="关闭更新提示">×</button>';
}
async function manualUpdate(day=''){
 if(typeof day!=='string')day='';
 if(checking)return;
 if(!day&&Date.now()-checkStarted<30000){tell('刚刚查过，请等 '+Math.ceil((30000-Date.now()+checkStarted)/1000)+' 秒再更新');return}
 if(day)f.archiveOnly=false;
 if(!day)checkStarted=Date.now();
 checking=true;banner();
 const button=$('[data-action=lookupDay]');
 if(button){button.disabled=true;button.textContent='查询中…'}
 let ids=[],sources=[],matched=0;
 try{
  const result=await window.umbrellaQuickCheck(feed.catalog,day);
  matched=result.items.length;
  sources=result.sources;
  const stamp=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  ids=addFinds(result.items,stamp);
  if(ids.length)saveFinds();
 }catch{
  sources=[{name:'手动更新',status:'error',message:'查询未完成，请稍后重试。'}];
 }finally{
  checking=false;lastCheck={ids,sources,matched,day,time:formatTime(new Date().toISOString())};
  banner();
  if(ids.length||day){
   $('#aboutTimeCount').textContent=indexTimeCoverage();
   refresh(false,true);
  }
 }
}
function quickInfo(){
 openPanel('手动更新',`<div class="checkResult">
 <strong>${lastCheck?'最近查新 · '+h(lastCheck.time)+' 北京时间':'当前浏览器查新'}</strong>
 <p>「手动更新」查今天和昨天，「补查当天」查指定发表日期。浏览器会查核心期刊及部分题名关键词。只发送站点预设的期刊和主题，不发送你的检索词、收藏或笔记。</p>
 ${lastCheck?lastCheck.sources.map(s=>`<section><strong>${h(s.name)}</strong>　${h(({ok:'完成',partial:'部分完成',error:'未完成'})[s.status]||'待核对')}<p>${h(s.count||0)+' 篇匹配。'+h(s.message)}</p></section>`).join(''):''}
 <p>按 DOI 或 PMID 去重后，新题录会标注「本机查到」。它们只保存在此浏览器，待全站收录后自动换成正式记录。站内翻译和摘要以全站更新为准。</p>
 <h3>站主更新全站</h3>
 <p>每天 05:17 和 16:17（北京时间）计划自动检索。想提前检索、翻译并发布，请用有写入权限的 GitHub 账号打开工作流，点击 Run workflow，保留 main 和默认 4 天，再确认运行。</p>
 ${links('打开全站更新工作流 ↗',workflowURL,'ext')}</div>`);
}

function banner(){
 const notices=[];
 if(feed.mode==='daily'&&papers.length&&Number.isFinite(Date.parse(feed.generatedAt))){
  const generated=formatTime(feed.generatedAt);
  const stamp=generated.slice(0,10)===today?generated.slice(11):generated.slice(5);
  notices.push(`<button type="button" class="feedState" data-action="sources" title="文献更新 · 北京时间 ${h(generated)}${bad?'，部分来源未取完':''}"><i class="statusLamp ${bad?'partialDot':''}"></i><time>${h(stamp)} 更新</time>${bad?'<span class="srOnly">部分来源未取完</span>':''}</button><button type="button" id="manualUpdate" data-action="quick" aria-label="手动更新" title="手动更新 · 在本机查新近两天的论文" ${checking?'disabled aria-busy="true"':''}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/></svg></button>`);
  if(location.protocol!=='file:'&&Date.now()-Date.parse(feed.generatedAt)>48*3600000)notices.push('索引已超过 48 小时未更新。');
 }
 if(location.protocol==='file:'&&feed.mode==='daily')notices.push(links('离线快照 · 打开在线版 ↗',siteURL,'ext'));
 if(bad||notices.length){
  notices.push('<button type="button" id="newSnapshot" data-action="loadIndex" hidden>载入新版</button>');
 }
 if(memoryOnly)notices.push('浏览器存储不可用，本次收藏和设置仅在当前页面有效。请在阅读设置里导出备份。');
 $('#notice').innerHTML=notices.join(' ');$('#notice').hidden=!notices.length;
 manualNotice();
}
banner();
function theme(){
 document.documentElement.dataset.theme=prefs.dark?'night':'day';
 document.documentElement.dataset.motion=prefs.still?'off':'on';
}
theme();
const pad=n=>String(n).padStart(2,'0');
let calendarAxis='';
function calendar(){
 const axis=calendarAxis||mode, published=new Map(),ingested=new Map();
 for(const p of matching){
  published.set(p.date,1+(published.get(p.date)||0));
  ingested.set(p.firstSeen,1+(ingested.get(p.firstSeen)||0));
 }
 const counts=axis==='date'?published:ingested;
 if(!month||month.length!==7)month=monthOf(f.date)||[...counts.keys()].filter(x=>x&&x.length>=7).sort().pop()?.slice(0,7)||monthOf(today);
 if(month>monthOf(today))month=monthOf(today);
 const [y,m]=month.split('-').map(Number);
 const count=new Date(Date.UTC(y,m,0)).getUTCDate(),shift=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
 let html=`<div class="calAxis" role="group" aria-label="日历按哪种日期显示">
 <button data-calendar-axis="date" aria-pressed="${axis==='date'}">最新发表</button>
 <button data-calendar-axis="firstSeen" ${online?'disabled':''} aria-pressed="${axis==='firstSeen'}">最近更新</button>
 <button data-action="calToday">回到本月</button></div>
 <div class="monthBar"><h2 aria-live="polite">${y} 年 ${m} 月</h2>
 <button data-action="prev" aria-label="上个月" ${month<='1500-01'?'disabled':''}>${ico('prev')}</button>
 <button data-action="next" aria-label="下个月" ${month>=monthOf(today)?'disabled':''}>${ico('next')}</button></div>
 <div class="calGrid">${[...'一二三四五六日'].map(w=>`<span class="wd">${w}</span>`).join('')}${'<span></span>'.repeat(shift)}`;
 for(let d=1;d<=count;d++){
  const ds=month+'-'+pad(d),n=counts.get(ds)||0,pub=published.get(ds)||0;
  const alt=!n&&axis==='firstSeen'&&pub>0;
  const why=n?(axis==='firstSeen'?'收录 ':'发表 ')+n+' 篇':alt?'查看当天发表的 '+pub+' 篇':'可按发表日期补查';
  const label=ds+' · '+(ds>today?'未来日期':why);
  const pressed=axis===mode&&(weekly?periodStart(ds)===week:ds===f.date);
  html+=`<button data-date="${ds}" title="${label}" aria-label="${label}" ${ds===today?'aria-current="date"':''} aria-pressed="${pressed}" class="${n?'has':alt?'publishedOnly':''}" ${ds>today?'disabled':''}>${d}</button>`;
 }
 const info=axis==='firstSeen'?'高亮日期有更新。当天没有收录时，点日期会改看发表日。':'高亮日期有论文发表。其他过去的日期也可以选择。';
 $('#calendar').innerHTML=html+`</div>
 <p class="calReason">${info}暂无记录时，可点「补查当天」联网检索。</p>
 <div class="calhint"><input type="date" id="jumpDay" aria-label="输入具体日期" min="1500-01-01" max="${today}" value="${f.date||month+'-01'}">
 <button data-action="jumpToDay">前往</button><button data-action="allDates">全部日期 ${ico('next')}</button></div>`;
}
function openCalendar(){
 calendarAxis=mode;
 month=monthOf(f.date||rangeAnchor||date(rows[0]||{}))||monthOf(today);
 openPanel('日期导航','');body.append($('#calendar'));calendar();
}
function chooseDate(ds){
 if(!ds||ds>today||ds<'1500-01-01')return;
 const axis=calendarAxis||mode;
 const usePublication=axis==='firstSeen'&&!matching.some(p=>p.firstSeen===ds);
 const next=usePublication?'date':axis;
 if(mode!==next){mode=next;f.date='';week=''}
 clearReview();
 calendarAxis='';month=monthOf(ds);f.archiveOnly=false;
 foldedDays.delete(ds);rangeAnchor=ds;
 if(weekly&&matching.some(p=>date(p)===ds))week=periodStart(ds);
 else{weekly=false;monthly=false;yearly=false;clearReview();week='';f.date=ds}
 closePanel();refresh(true);
 if(usePublication)tell('当天没有匹配的收录记录，已改看发表日');
}
function metricStamp(raw,dayOnly=false){
 if(!strictInstant(raw))return '';
 const stamp=formatTime(raw);
 return `<time datetime="${h(raw)}">${h(dayOnly?stamp.slice(0,10):stamp)}</time>`;
}
function jif(p,full=false){
 const j=p.jif,info='影响因子是期刊层面的指标，不代表单篇论文的质量。';
 if(!hasMetric(j)){
  return full?'<dt>JIF</dt><dd class="metricRow" data-jif-state="unverified"><strong class="metricHint">暂无匹配值</strong><small>该刊未匹配到年度指标。筛选时可选择保留缺值论文。</small></dd>':'<span class="jifUnknown" title="本站暂未匹配该期刊的年度影响因子">JIF 暂缺</span>';
 }
 const ref=j.checkStatus==='reference';
 const label='JIF '+h(Number.isInteger(j.value)?j.value.toFixed(1):j.value)+' · '+h(j.year);
 if(!full)return links(label+(ref?' 参考':''),j.url,'jif',(ref?'ShowJCR 年度参考表，按 ISSN 匹配。':'期刊官网。')+info);
 const state=ref?'reference':j.checkStatus==='confirmed'||j.checkStatus==='retained'?j.checkStatus:'manual';
 const last=metricStamp(j.checkedAt,true),changed=metricStamp(j.lastChangedAt,true);
 const status=ref?'ShowJCR 汇编的年度参考值，按 ISSN 匹配，未逐刊核对官网。':state==='retained'?'本轮未能核实更新，保留上次已核数据。':state==='manual'?'已核目录值，尚无自动确认记录。':'已与公开来源核对。';
 return `<dt>JIF</dt><dd class="metricRow" data-jif-state="${state}">
 <strong>${label}</strong>${links('查看来源：'+h(j.source||'期刊指标页')+' '+ico('up'),j.url,'ext metricSource')}
 <small${state==='retained'?' class="metricHint"':''}>${status}</small>${last?`<small>上次核实：${last}（北京时间）${changed?' · 本站数值更新：'+changed:''}</small>`:changed?`<small>本站数值更新：${changed}（北京时间）</small>`:''}<small>${info}</small>
 </dd>`;
}
function titleButton(p,j){
 return `<button type="button" class="titleOpen" data-action="expand" aria-controls="ab${j}" aria-expanded="${opened.has(j)}" title="展开摘要与来源">${h(title(p))}</button>`;
}
function titleAside(p){
 if(!auto)return '';
 if(p.titleMachine)return `<small class="srOnly" title="${p.deviceTitle?'本机翻译':p.titleEngine?'HY-MT 自动翻译':'参考译文'} · 展开可对照原题">${p.assisted?'AI 译题':p.deviceTitle?'本机机译':p.titleEngine?'机译':'未核机译'}</small>`;
 return '';
}
function strictInstant(raw){
 if(typeof raw!=='string')return false;
 const m=raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/i);
 if(!m)return false;
 const [y,mo,d,hour,min,sec]=m.slice(1,7).map(x=>Number(x||0));
 if(y<1000||mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate()||hour>23||min>59||sec>59)return false;
 if(m[7].toUpperCase()!=='Z'&&(Number(m[7].slice(1,3))>14||Number(m[7].slice(4))>59||m[7].slice(1,3)==='14'&&m[7].slice(4)!=='00'))return false;
 return Number.isFinite(Date.parse(raw));
}
function exactTime(p,indexMode){
 const raw=indexMode?p.firstSeenAt:p.publishedAt,source=indexMode?'':safe(p.publishedAtSource);
 if(!strictInstant(raw)||(!indexMode&&(!source||p.publishedAtType!=='publisher-online'||p.publishedAtPrecision!=='minute')))return '';
 const day=indexMode?p.firstSeen:p.date,beijing=formatTime(raw);
 const converted=beijing.slice(0,10);
 if(indexMode?day!==converted:(p.dateType!=='在线发表'||(day!==converted&&day!==raw.slice(0,10))||/T00:00(?::00(?:\.0+)?)?(?:Z|[+-])/i.test(raw)))return '';
 const clock=beijing.slice(0,10)===day?beijing.slice(11):'北京时间 '+beijing.slice(5);
 const label=indexMode?(p.quick?'本机查到 ':'本站收录 ')+beijing:'上线 '+clock;
 const title=(indexMode?(p.quick?'手动查询时间 ':'本站首次收录时间 '):'出版社首发时间 ')+beijing+'（北京时间）';
 const active=indexMode===(mode==='firstSeen');
 const mark=`<time class="${active?'timelineTime':'secondaryTime'}" datetime="${h(raw)}" title="${h(title)}">${h(label)}</time>`;
 return source?links(mark,source,'clockSource',title):mark;
}
function paperDates(p,full=false){
 const online=exactTime(p,false);
 const published=p.date?`<time datetime="${h(p.date)}">${h(p.dateType||'发表')} ${h(p.date)}</time>`:'发表日期待核';
 const first=p.remote?'联网 · '+h(p.discovery.join(' / ')):exactTime(p,true)||(p.firstSeen?`<time datetime="${h(p.firstSeen)}">本站收录 ${h(p.firstSeen)}</time>`:'收录日期待核');
 if(!full&&mode==='date')return `<span class="paperDates"><span class="pubDate">${online||(!p.date||p.dateType!=='在线发表'?published:'')}</span></span>`;
 return `<span class="paperDates"><span class="pubDate">${published}${online?' '+online:''}</span><span class="inDate">${first}</span></span>`;
}
function card(p,i){
 const tags=D.labels(p),kind=D.kind(p);
 const summary=groups([...tags.filter(t=>t!==kind).slice(0,2),kind]);
 const j=paperIndex.get(p),reported=reportCount(p),hasReportLink=distinct(p.reports).length>0||relatedNews(p).length>0;
 return `<article class="paper" data-i="${j}" ${read.has(p.id)?'data-read':''} tabindex="0" style="--delay:${Math.min(6,i)*32}ms">
 <div class="metadata"><button type="button" data-action="journal" class="journal" title="查看本刊论文">${h(p.journal)}</button>${jif(p)}<button type="button" class="summaryMark" data-action="expand" aria-controls="ab${j}" aria-expanded="${opened.has(j)}" ${abstractStatus(p)?'':'hidden'}>${abstractStatus(p)}</button>${paperDates(p)}${hasReportLink?`<button class="count" aria-controls="ab${j}" aria-expanded="${opened.has(j)}" data-action="expand">${reported?`${reported} 条报道`:relatedNews(p).length?'关联报道':'相关入口'}</button>`:''}</div>
 <h3 ${auto&&p.titleZh||chinese(p.title)?'':'lang="en"'}>${titleButton(p,j)}${titleAside(p)}</h3>
 ${bilingual()&&p.titleZh?`<p class="originalLine" lang="en" translate="no">${h(p.title)}</p>`:''}
 ${summary.length?`<div class="cardTags">${summary.map(t=>`<button data-topic="${h(t)}" aria-pressed="${f.topics.includes(t)}">${h(t)}</button>`).join('')}</div>`:''}
 ${view==='saved'?`<button data-action="note" class="notePreview">${h([noteFor(p).folder,noteFor(p).note].filter(Boolean).join(' · ')||'整理收藏')}</button>`:''}
 <div class="corner"><button type="button" class="tool sharePaper" data-action="share" aria-haspopup="dialog" aria-label="分享论文" title="分享论文">${ico('share')}</button><button class="tool bookmark" data-action="bookmark" aria-pressed="${saved.has(p.id)}" aria-label="收藏" title="收藏 (S)">${ico('bookmark')}</button><button class="tool open" data-action="expand" aria-controls="ab${j}" aria-label="摘要与来源" title="摘要与来源" aria-expanded="${opened.has(j)}">${ico('down')}</button></div>
 <div class="detail" id="ab${j}" ${opened.has(j)?'':'hidden'}>${opened.has(j)?detail(p,j):''}</div></article>`;
}
// Fold by civil date, never by row number. A different query must reveal its hits.
const foldedDays=new Set(),dayEffects=new WeakMap();
let foldScope='';
function toggleDay(button){
 const dateKey=button.dataset.day,body=document.getElementById(button.getAttribute('aria-controls'));
 if(!body)return;
 const close=!foldedDays.has(dateKey);
 if(close)foldedDays.add(dateKey);else foldedDays.delete(dateKey);
 if(body.contains(document.activeElement))button.focus({preventScroll:true});
 button.setAttribute('aria-expanded',String(!close));
 button.closest('section').classList.toggle('isFolded',close);
 const old=dayEffects.get(body),start=body.hidden?0:body.getBoundingClientRect().height;
 const alpha=body.hidden?0:Number(getComputedStyle(body).opacity);
 if(old){old.onfinish=null;old.cancel();dayEffects.delete(body)}
 body.toggleAttribute('inert',close);
 body.hidden=false;
 const finish=()=>{body.hidden=close;dayEffects.delete(body);if(typeof progress==='function')progress()};
 if(reduced()||!body.animate||body.scrollHeight>innerHeight*3){finish();return}
 const motion=body.animate([
  {height:start+'px',opacity:alpha,overflow:'hidden'},
  {height:(close?0:body.scrollHeight)+'px',opacity:close?0:1,overflow:'hidden'}
 ],{duration:close?155:210,easing:'cubic-bezier(.25,.7,.25,1)'});
 dayEffects.set(body,motion);
 motion.onfinish=()=>{if(dayEffects.get(body)===motion)finish()};
}
function draw(target=null){
 const scope=JSON.stringify([mode,view,f,weekly?review:'',weekly?subset:'']);
 if(scope!==foldScope){foldedDays.clear();foldScope=scope}
 const arr=weekly?weekRows():matching.filter(p=>!f.date||date(p)===f.date);
 rows=arr;datePages=buildDatePages(arr,date);
 if(target){
  let at=arr.findIndex(p=>p===target);
  if(at<0)at=arr.findIndex(p=>date(p)===rangeAnchor);
  if(at>=0)page=pageForIndex(at);
 }
 page=Math.min(Math.max(1,page),pageCount());
 calendar();
 $('#result').textContent=arr.length?'已更新时间线':'暂无匹配论文';
 if($('#shown'))$('#shown').textContent='当前结果 '+arr.length+' 篇';
 $('#zh').setAttribute('aria-checked',auto);
 $('#titleDisplay').value=!auto?'en':bilingual()?'both':'zh';
 $('#savedCount').textContent=saved.size||'';
 // Rebuild the current page; date counts always reflect the complete filtered result.
 dayTotals.clear();
 for(const p of arr)dayTotals.set(date(p),1+(dayTotals.get(date(p))||0));
 main.replaceChildren();
 if(arr.length){const range=pageRange();renderCards(range.start,range.end);}
 else main.innerHTML=empty();
}

const dayTotals=new Map();
function renderCards(start,stop){
 let html='';
 for(let i=start;i<stop;){
  const ds=date(rows[i]),first=i;
  let cards='';
  do{cards+=card(rows[i],i-start);i++}while(i<stop&&date(rows[i])===ds);
  const weekday='日一二三四五六'[new Date(ds).getUTCDay()];
  const closed=foldedDays.has(ds),uid='day-'+first;
  const name=ds?`<time datetime="${h(ds)}"><b>${h(ds.length===4?ds:ds.length===7?ds.slice(5)+' 月':ds.slice(5).replace('-','.'))}</b></time>`:'日期未知';
  html+=`<section class="dayGroup${closed?' isFolded':''}"><div class="dayHead"><h2><button type="button" class="dayToggle" data-day="${h(ds)}" aria-expanded="${!closed}" aria-controls="${uid}" aria-label="${h(ds||'日期未知')}，${dayTotals.get(ds)} 篇论文">${name}<span class="dayChevron" aria-hidden="true"><svg class="i" viewBox="0 0 12 12"><path d="M1.75 4h8.5L6 9Z" fill="currentColor" stroke="none"/></svg></span></button>${ds?`<span>${ds.length===4?'仅年份':h(ds.slice(0,4))+(ds.length===10?' · 周'+weekday:' · 仅年月')}</span>`:''}</h2><span class="qty">${dayTotals.get(ds)} 篇</span><button aria-label="当天标为已读" title="当天标为已读" data-batch="${h(ds)}">${ico('done')}</button></div><div class="dayBody" id="${uid}"${closed?' hidden inert':''}>${cards}</div></section>`;
 }
 if(html)main.insertAdjacentHTML('beforeend',html);
}

// Only already available results count towards pagination. Network expansion stays explicit.
// Rows are ordered by their exact publication/collection date key. Preserve distinct
// partial and unknown date keys; never invent a date or divide one date across pages.
function buildDatePages(items,keyOf){
 const out=[];
 let start=0,keys=[];
 for(let i=0;i<items.length;i++){
  const key=keyOf(items[i]);
  if(keys.length===0||key!==keys[keys.length-1]){
   if(keys.length===datesPerPage){out.push({start,end:i,keys});start=i;keys=[]}
   keys.push(key);
  }
 }
 if(keys.length)out.push({start,end:items.length,keys});
 return out;
}
const pageCount=()=>Math.max(1,datePages.length);
const pageRange=(n=page)=>datePages[n-1]||{start:0,end:0,keys:[]};
const pageForIndex=i=>Math.max(1,datePages.findIndex(r=>i>=r.start&&i<r.end)+1);
function syncTail(){
 const total=rows.length,pages=pageCount(),tail=$('#readTail'),head=$('#readHead');
 const navs=$$('.pageNav'),forms=$$('.pageJump');
 tail.hidden=!total||pages<=1;head.hidden=!total||pages<=1;
 for(const nav of navs)nav.hidden=pages<=1;
 for(const form of forms){
  form.hidden=pages<=1;
  const field=form.querySelector('input');
  field.placeholder="";
  field.title=`请输入 1 至 ${pages} 的整数`;
 }
 if(!total){for(const nav of navs)nav.replaceChildren();return}
 const range=pageRange(),days=range.keys.filter(key=>/^\d{4}-\d{2}-\d{2}$/.test(key)).length;
 const extra=range.keys.length-days;
 const groups=extra?(days?`${days} 天 + ${extra} 组日期未详`:`${extra} 组日期未详`):`${days} 天`;
 const summary=`第 ${page} / ${pages} 页 · ${groups} · ${range.end-range.start} / ${total} 篇`;
 $('#readProgress').textContent=summary;$('#readProgressTop').textContent=summary;
 const nums=pages<=7?Array.from({length:pages},(_,i)=>i+1):
  [...new Set([1,2,3,page-1,page,page+1,pages].filter(n=>n>=1&&n<=pages))].sort((a,b)=>a-b);
 const item=(n,label,extra='')=>`<button type="button" class="pageBtn${n===page&&label===String(n)?' current':''}" data-page-number="${n}" aria-controls="feed" ${extra}>${label}</button>`;
 let buttons=item(page-1,'‹',`aria-label="上一页" title="上一页" ${page===1?'disabled':''}`);
 let prev=0;
 for(const n of nums){
  if(prev&&n-prev===2)buttons+=item(prev+1,String(prev+1),`aria-label="第 ${prev+1} 页"`);
  else if(prev&&n-prev>2)buttons+='<span class="pageGap" aria-hidden="true">…</span>';
  buttons+=item(n,String(n),`aria-label="第 ${n} 页" ${n===page?'aria-current="page"':''}`);
  prev=n;
 }
 buttons+=item(page+1,'›',`aria-label="下一页" title="下一页" ${page===pages?'disabled':''}`);
 for(const nav of navs)nav.innerHTML=buttons;
}
function clearJump(){
 for(const form of $$('.pageJump')){
  form.querySelector('input').value='';
  form.querySelector('input').removeAttribute('aria-invalid');
  form.querySelector('.pageJumpError').textContent='';
 }
}
for(const form of $$('.pageJump')){
 const field=form.querySelector('input'),error=form.querySelector('.pageJumpError');
 let composing=false;
 field.addEventListener('compositionstart',()=>{composing=true});
 field.addEventListener('compositionend',()=>{composing=false});
 field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');error.textContent=''});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(composing)return;
  const value=field.value.trim().replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296));
  const target=/^[0-9]+$/.test(value)?Number(value):NaN;
  if(!Number.isSafeInteger(target)||target<1||target>pageCount()){
   field.setAttribute('aria-invalid','true');
   error.textContent=`请输入 1 至 ${pageCount()} 的整数`;
   field.focus({preventScroll:true});return;
  }
  clearJump();
  if(target===page){main.focus({preventScroll:true});($('#readHead').hidden?main:$('#readHead')).scrollIntoView({block:'start',behavior:'instant'});return}
  changePage(target);
 });
}
function changePage(next,edge=null){
 if(!Number.isInteger(next)||next<1||next>pageCount()||page===next)return;
 clearJump();page=next;
 draw();syncTail();scheduleTranslations();
 const list=$$('.paper').filter(el=>!el.closest('.dayBody[hidden],.dayBody[inert]'));
 const target=edge==='last'?list.at(-1):edge==='first'?list[0]:main;
 (target||main).focus({preventScroll:true});
 const scrollTarget=edge?(target||main):($('#readHead').hidden?main:$('#readHead'));
 scrollTarget.scrollIntoView({block:edge==='last'?'end':'start',behavior:'instant'});
 progress();
}

const modal=$('#modal'),body=$('#modalBody'),main=$('#feed');
let noticeTimer,undo=null;
const pressed=(selector,state)=>$(selector).setAttribute('aria-pressed',String(state));
function persist(){
 prefs.auto=auto;
 prefs.saved=[...saved];prefs.read=[...read];
 try{localStorage.setItem(key,JSON.stringify(prefs))}catch{memoryOnly=true;banner()}
}
function tell(text,fn=null){
 clearTimeout(noticeTimer);undo=fn;
 $('#toast').textContent=text;
 if(fn)$('#toast').insertAdjacentHTML('beforeend','<button data-action="undo">撤销</button>');
 $('#toast').classList.add('show');
 noticeTimer=setTimeout(()=>{$('#toast').classList.remove('show');undo=null},fn?5500:3000);
}
function park(){
 for(const selector of ['#calendar','.modes','#calMobile','#zh','#export']){
  const el=$(selector);if(el&&body.contains(el))$('#toolsHome').append(el)
 }
}
// Safari and embedded browsers without native modal dialogs.
if(typeof modal.showModal!=='function'){
 let previous;
 modal.classList.add('legacyPanel');
 modal.setAttribute('role','dialog');
 modal.setAttribute('aria-modal','true');
 modal.showModal=()=>{
  previous=document.activeElement;
  modal.open=true;modal.setAttribute('open','');
  document.body.classList.add('panelOpen');
  modal.querySelector('[autofocus]').focus();
 };
 modal.close=()=>{
  modal.open=false;modal.removeAttribute('open');
  document.body.classList.remove('panelOpen');
  modal.dispatchEvent(new Event('close'));
  previous?.focus();
 };
 document.addEventListener('keydown',e=>{
  if(!modal.open)return;
  if(e.key==='Escape'){e.preventDefault();modal.close();return}
  if(e.key!=='Tab')return;
  const list=Array.from(modal.querySelectorAll('button,input,a[href],select,textarea,[tabindex]')).filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);
  const edge=e.shiftKey?0:list.length-1;
  if(list.length&&document.activeElement===list[edge]){e.preventDefault();list[list.length-1-edge].focus()}
 });
}
function openPanel(titleText,html){
 park();
 modal.classList.toggle('widePanel',titleText==='收录与更新');
 $('#modalTitle').textContent=titleText;
 body.innerHTML=html;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function closePanel(){if(modal.open)modal.close()}
modal.addEventListener('close',()=>{if(!modal.open){calendarAxis='';park()}});
modal.addEventListener('click',e=>{if(e.target===modal)closePanel()});
// Inspect the same-origin Pages manifest. Never send a user's search or local library.
const currentVersion=document.querySelector('script[src*="data/feed.js"]')?.src;
let versionPending=false,versionChecked=0,versionText='',newerIndex=false;
function renderFreshness(){
 const el=$('#indexFreshness');
 if(el)el.innerHTML=`<span>${h(versionText)}</span>${newerIndex?'<button type="button" data-action="loadIndex">载入新版</button>':'<button type="button" data-action="checkIndex" '+(versionPending?'disabled':'')+'>检查版本</button>'}`;
 const badge=$('#newSnapshot');
 if(badge)badge.hidden=!newerIndex;
}
async function checkIndex(force=false){
 if(!currentVersion||location.protocol==='file:'||versionPending||document.hidden)return;
 if(!force&&Date.now()-versionChecked<300000){renderFreshness();return}
 const version=new URL(currentVersion).searchParams.get('v');
 if(!version)return;
 versionPending=true;versionText='正在检查站点版本…';renderFreshness();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
 try{
  const res=await fetch('./index.html?check='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!res.ok)throw Error();
  const latest=(await res.text()).match(/src="\.\/data\/feed\.js\?v=([a-f0-9]{16})"/i)?.[1];
  if(!latest)throw Error();
  newerIndex=latest!==version;
  versionChecked=Date.now();
  versionText=newerIndex?'全站有新数据。载入后将重置当前筛选。':formatTime(new Date().toISOString()).slice(5)+' 已检查，当前为最新发布版';
 }catch{versionText='版本检查暂不可用，仍显示本页数据'}
 finally{clearTimeout(timeout);versionPending=false;renderFreshness()}
}
if(currentVersion&&location.protocol!=='file:'){
 setInterval(()=>{if(!document.hidden)checkIndex()},300000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkIndex()});
}
function scopeLive(){
 const num=papers.filter(p=>p.quick).length;
 const s=online;
 const last=lastCheck?lastCheck.time:'';
 const msg=checking?'本机正在查新':last?last+' 本机查新'+(lastCheck.sources.every(x=>x.status==='error')?'未成功':`新增 ${lastCheck.ids.length} 篇`):'此浏览器累计补充';
 const summary=s?`<p>联网检索「${h(s.lab?.name||s.raw)}」，已合并 ${s.ids.size} 篇，含站内匹配。${s.providers.some(x=>x.busy)?'数据库仍在返回结果。':s.providers.some(x=>x.failure)?'有数据库未响应。':s.providers.some(x=>!x.done)?'可继续加载。':'本次取数已结束。'}</p>`:'';
 const el=$('#liveCoverage');
 if(el)el.innerHTML=`<p>${h(msg)}${checking||last?'，本机共补充':' '} ${num} 篇。${num?'<button data-action="quickView">查看本机补充 ↗</button>':''}</p>${summary}`;
}
function newsSummary(){
 const data=feed.autoCoverage;
 if(!data?.sources?.length)return '<p>这份索引尚无新闻采集记录。</p>';
 const items=data.links||[],n=data.sources.reduce((a,s)=>a+(Number(s.count)||0),0);
 return `<h3>自动聚合的研究报道</h3>
 <p class="stampLine">${h(formatTime(data.checkedAt))} 北京时间 · 扫描 ${n} 条新闻 · 累计关联 ${items.length} 条</p>
 ${items.length?newsList(items.slice(0,3))+'<button type="button" class="scopeLink" data-action="allNews">查看有关联的论文 ↗</button>':'<p>本次没有找到标识符对应的报道。报道数量不能衡量论文质量。</p>'}
 <details><summary>查看 ${data.sources.length} 个机构的采集情况</summary>
 <p>订阅源中出现论文的 DOI 或 PMID 时自动关联。同一报道合并显示，刊物目录与论文原文单独列出。旧链接在订阅轮换后仍会保留。</p>
 ${data.sources.map(s=>`<div class="dbLine"><div><strong>${h(s.name)}</strong><span>本轮扫描 ${h(s.count)} · 匹配 ${h(s.matched)}</span><b class="healthLabel" data-state="${h(s.status)}">${s.status==='ok'?'完成':s.status==='partial'?'部分完成':'暂不可用'}</b></div></div>`).join('')}
 <p>尚未自动接入公众号、X-MOL 等渠道。未匹配到链接不代表没有报道。</p></details>`;
}
function metricRefresh(){
 const m=feed.metricRefresh,stamp=metricStamp(m?.checkedAt,true);
 const withJif=feed.papers.filter(p=>hasMetric(p.jif)),count=withJif.length;
 const ref=withJif.filter(p=>p.jif.checkStatus==='reference').length;
 const checked=metricStamp(feed.annualCheck?.checkedAt,true);
 return `<details data-jif-refresh><summary>影响因子覆盖了哪些论文？</summary>
 <p>本站论文中，${count-ref} 篇匹配期刊官网值，${ref} 篇匹配年度参考表，${feed.papers.length-count} 篇暂缺。JIF 是期刊指标，不能据此判断单篇论文的可靠性。</p>
 <p>同年优先采用期刊官网。标「参考」的数值来自 ShowJCR，按纸本或电子 ISSN 匹配。点击数值可看出处。${checked?'上次更新参考表 '+checked+'。':''}${feed.annualCheck?.status==='retained'?'本轮未取得新表，沿用上次数据。':''}</p>
 <p>设置最低 JIF 后默认只看达标论文。怕漏文时可选「同时保留缺值」，也可以单看没有匹配值的论文。</p>
 ${m&&stamp?`<p>${stamp} 自动核查 ${h(m.enabled)} 本期刊，确认 ${h(m.confirmed)} 本，另有 ${h(m.failed)} 本未能核实，其中 ${h(m.retained)} 本沿用此前核实的值。以上仅为自动核查的官网，不含年度参考表。</p>`:''}</details>`;
}
function coverageAdvice(s){
 if(!s||s.status==='off'||s.status==='idle')return '本轮未检索。';
 if(s.status==='error')return '来源本轮未返回可用题录，旧记录已保留。';
 const issues=[];
 const msg=String(s.message||'');
 if(/上限|截断/.test(msg))issues.push(s.name==='PubMed'?'超过本轮检索上限':'部分期刊超过本轮读取上限');
 if(/元数据|不完整|缺失/.test(msg))issues.push('部分记录缺少题录信息');
 if(/超时|时间预算|Timeout/.test(msg))issues.push('在时限内未取完');
 if(/失败|暂不可用/.test(msg))issues.push('有请求未成功');
 if(s.status==='partial')return (issues.join('，')||'部分检索批次未完成')+'。';
 return s.name==='PubMed'?'涵盖监测期刊与专题检索。':'涵盖监测期刊已提交的记录。';
}
function sources(){
 const index=feed.papers,daily=feed.mode==='daily',stamp=formatTime(feed.generatedAt);
 const day=daily&&stamp!=='暂无'?stamp.slice(0,10):'';
 const fresh=day?index.filter(p=>p.firstSeen===day):[];
 const earlier=fresh.filter(p=>p.date&&p.date<day).length;
 const published=day?index.filter(p=>p.date===day).length:0;
 const dbs=['PubMed','Crossref'].map(name=>feed.sources.find(s=>s.name===name)||{name,status:'idle'});
 const statuses={ok:'完成',error:'未能获取',partial:'部分完成',idle:'未检索',off:'未启用'};
 const impaired=dbs.filter(s=>s.status!=='ok');
 const windowText=dbs.map(s=>s.message?.match(/^(\d{4}-\d{2}-\d{2}) 至 (\d{4}-\d{2}-\d{2})/)?.[0]).find(Boolean);
 const journals=feed.catalog?.journals||[],topics=feed.catalog?.topics||[];
 const processed=papers.slice(0,index.length);
 const titleCount=processed.filter(p=>p.reviewTitle||p.assisted||p.unreadTitle||chinese(p.title)).length;
 const latest=feed.neuralTranslation;
 const nChinese=processed.filter(p=>p.reviewAbstract||p.unreadAbstract).length;
 const pendingChinese=processed.filter(p=>canReadAbstractZh(p)&&!p.abstractZh&&!originalLookup(p)&&!chinese(p.abstract)&&(!p.language||['eng','en'].includes(p.language))).length;
 const keyword=view==='saved'?'':[f.search,f.keyword].filter(Boolean).join(' ');
 const offline=location.protocol==='file:';
 const stale=day&&Date.now()-Date.parse(feed.generatedAt)>48*3600000;
 openPanel('收录与更新',`<div class="scopeReview">
 <div class="scopeStamp"><strong>${offline?'离线快照':'最近一次文献更新'}</strong><span>${day?h(stamp)+' 北京时间':'样本预览'}</span></div>
 <p class="scopeSmall">每天北京时间 05:17、16:17 计划检索。以下记录随发布更新，任务可能排队。</p>
 ${!offline&&currentVersion?'<div id="indexFreshness" role="status"></div>':''}
 ${offline||stale?`<p class="lateIndex">${offline?'离线版保留了下载时的数据。':'全站已超过 48 小时没有新索引。'} ${links('打开在线版 ↗',siteURL,'ext')}</p>`:''}
 ${day?`<div class="scopeNumbers">
 <button data-action="scopeNew" ${!fresh.length?'disabled':''}><span>${h(day.slice(5))} 新发现</span><b>${fresh.length}</b> 篇 ${fresh.length?ico('next'):''}</button>
 <button data-action="scopePub" ${!published?'disabled':''}><span>${h(day.slice(5))} 发表</span><b>${published}</b> 篇 ${published?ico('next'):''}</button></div>
 <p class="scopeHint">${earlier?`首次收录中有 ${earlier} 篇此前已发表。`:''}两组可能重叠，点击数字查看对应论文。</p>`:''}
 <details><summary>中文标题与作者摘要</summary>
 <p>当前有 ${titleCount} 篇可读中文标题，${nChinese} 篇可读中文摘要。另有 ${pendingChinese} 篇已有原文的摘要待补译。临时在线读取的摘要单独显示。</p>
 ${latest?`<p>上次自动翻译　${h(formatTime(latest.checkedAt))} 北京时间<br>${latest.status==='unavailable'?'上轮模型不可用，后台会自动重试。':[['title','标题'],['abstract','摘要']].map(([field,label])=>{const t=latest[field]||{};return label+'　新增 '+(t.added||0)+'，更新 '+(t.upgraded||0)+'，未通过 '+(t.failed||0)}).join('<br>')}</p>`:''}
 <p>每天随文献更新翻译，另在北京时间 00:37 和 11:37 计划补译。先处理新论文，也会分批更新旧译。自动检查术语、缩写和数值，无法保证语义完全正确。可在顶部切换双语查看原题。</p></details>
 <h3>${impaired.length?'本轮覆盖不完整':'本轮数据库检索已结束'}</h3>
 <p>${windowText?'检索日期为 '+h(windowText)+'。':''}${impaired.length?'有来源未返回全部记录，下一轮会自动回查。可用下方联网检索查看具体课题。':'两库结果已按 DOI 或 PMID 去重。出版商提交和数据库建档可能滞后。'}</p>
 ${dbs.map(s=>`<div class="dbLine"><div><strong>${s.name}</strong><span></span><b class="healthLabel" data-state="${h(s.status)}">${h(statuses[s.status]||'待更新')}</b></div><p>${coverageAdvice(s)}</p></div>`).join('')}
 <div class="supplement">
 <label for="supplementQuery">${impaired.length?'现在查你的课题':'检索监测范围外的论文'}</label>
 <div class="scopeSearch"><input id="supplementQuery" type="search" autocomplete="off" maxlength="320" placeholder="关键词、英文题名或 DOI" value="${h(keyword)}"><button type="button" data-action="scopeSearch">联网检索</button></div>
 <small>提交后同时查询 PubMed 和 Crossref，从全部年份开始，结果合并到时间线。</small>
 <details><summary>也可单独打开数据库</summary><div class="dbLinks"></div></details></div>
 <details><summary>手动查新与联网检索</summary><div class="liveBox"><div id="liveCoverage" role="status"></div></div></details>
 <details><summary>每日摘要自动补充</summary>
 <p>每天检索新论文后，系统按 DOI 和 PMID 为新旧论文查找摘要，并翻译符合条件的内容。未完成的记录自动排队重试。当前有 ${index.filter(p=>!hasAuthorAbstract(p)).length} 篇尚无站内摘要，其中可能包括没有作者摘要的文章。展开时会再尝试在线读取。</p>
 <p>${feed.abstractRefresh?.crossref?'上轮 Crossref 核对 '+h(feed.abstractRefresh.crossref.checked||0)+' 篇，另有 '+h(feed.abstractRefresh.crossref.failed||0)+' 篇未完成核对。':''}${feed.abstractRefresh?.databases?' 其他来源还有 '+h(feed.abstractRefresh.databases.remaining||0)+' 条待查或重试。各来源可能重叠。':''}</p></details>
 <details><summary>日常追踪的范围</summary>
 <p>${journals.length?`PubMed 检索 ${journals.filter(j=>j.core).length} 本核心期刊和 ${topics.length} 组专题词，Crossref 监测 ${journals.length} 本期刊。`:''}专题词用于查找线索，同一篇论文可有多项标签。只因期刊入选的论文不推断主题。</p>
 <p>通常回查最近 4 天，并匹配近 90 天发表、近期才建档的记录。系统自动翻页并去重。遇到上限或超时会显示部分完成。</p>
 ${dbs.map(s=>`<p>${s.name} 上次完整查询　${s.lastSuccess?h(formatTime(s.lastSuccess)):'尚无完整记录'}</p>`).join('')}</details>
 ${metricRefresh()}
 ${newsSummary()}
 <details><summary>查看上次全站检索的原始记录</summary>
 ${feed.sources.map(s=>`<p><strong>${h(s.name)}</strong>　${h(statuses[s.status]||'未知')}<br>${h(s.message)}</p>`).join('')}
 </details></div>`);
 scopeLive();checkIndex(true);
 const input=$('#supplementQuery');
 const updateLinks=()=>{
  const q=encodeURIComponent(input.value.trim());
  $('.scopeReview .dbLinks').innerHTML=links('查 PubMed ↗','https://pubmed.ncbi.nlm.nih.gov/'+(q?'?term='+q:''),'ext')+links('查 Crossref ↗','https://search.crossref.org/'+(q?'?q='+q:''),'ext');
 };
 input.addEventListener('input',updateLinks);updateLinks();
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();actions.scopeSearch()}});
}
function settings(){
 openPanel('阅读设置',`<div class="choices" id="choiceRow">
 ${[['autoRead','展开即标为已读',prefs.autoRead!==false],['dark','夜间阅读',!!prefs.dark],['still','关闭动效',!!prefs.still]].map(([name,label,value])=>`<button class="switch" role="switch" aria-checked="${value}" data-pref="${name}">${label}<i></i></button>`).join('')}</div>
 <p>系统开启“减少动态效果”时，动画会自动停用。</p>
 <p>时间线每页最多显示 7 个有结果的日期分组，同一天的论文不会拆分。日期未详的文献按已有精度分组。列表顶部和底部均可点击或输入页码跳转；联网检索更多结果始终由你确认。</p>
 <section><strong>译文与原文</strong>
 <p>中文优先时先显示后台译文，缺译的英文摘要会在本页自动补译。双语模式并列显示中英文题名。题名检查发现明显异常时保留原题。分享和导出沿用原题。</p>
 <div class="choices"><button class="switch" type="button" id="unreviewedMT" role="switch" aria-checked="${prefs.unreviewedMT===true}" data-action="unreviewed">显示未核题名机译<i></i></button></div>
 <p id="localState" ${prefs.unreviewedMT===true?'':'hidden'}>${translationStatus()}</p><button class="plainBtn" data-action="install" ${prefs.unreviewedMT===true&&engineState==='downloadable'?'':'hidden'}>下载浏览器语言包并启用</button>
 </section>
 <section><strong>作者摘要</strong>
 <div class="choices"><button type="button" class="switch" id="autoRead" role="switch" aria-checked="${prefs.liveAbstracts!==false}" data-action="toggleLive">展开时自动读取在线摘要<i></i></button></div>
 <p>后台每天自动补译。中文模式下，缺译的英文摘要在展开时自动翻译。浏览器无现成模型时会从本站加载英译中语言包（约 57 MB），无需另开网页。译文只在本机显示，可切换原文。术语、数字和结论方向有疑点时会提示。</p><p>本页没有摘要时，展开论文会用 DOI 或 PMID 直接向数据库请求该篇原摘要。在线读取的内容只在当前页面显示，不存入书签或导出文件。关闭此选项后仍可逐篇读取。</p></section>
 <section><strong>本机记录</strong><p>${memoryOnly?'当前浏览器无法保存，请在关闭前导出。':'收藏、已读和偏好仅存于本浏览器，不会在不同设备间自动同步。'}备份包括已读、收藏标识、文件夹、笔记和关注条件。导入时合并记录，同篇已有笔记优先保留。</p>
 <p>已收藏 ${saved.size} 篇 · 已读 ${read.size} 篇</p>
 <div class="btns"><button class="boxbtn" data-action="import">合并备份</button><button class="boxbtn primary" data-action="backup">导出记录</button></div></section>
 <section><button type="button" class="plainBtn" data-action="release">安布雷拉 v2.1.5　更新说明 ↗</button></section>
 <h3>快捷键</h3><p><kbd>/</kbd> 搜索　<kbd>J</kbd> 下一篇　<kbd>K</kbd> 上一篇</p><p><kbd>S</kbd> 收藏　<kbd>R</kbd> 已读　<kbd>Enter</kbd> 摘要与来源</p>`);
 $('#choiceRow').prepend($('#zh'));
}
function facetsFromFeed(){
 const result={topics:new Map(),journals:new Map()};
 const cat=Array.isArray(feed.catalog?.journals)?feed.catalog.journals:[];
 const seenCatalog=new Set();
 const byName=new Map(cat.map(j=>[norm(j.name),j]));
 const byISSN=new Map(cat.flatMap(j=>[j.issn,...(j.aliases||[])].filter(Boolean).map(issn=>[norm(issn).replace(/-/g,''),j])));
 for(const p of papers){
  if(p.remote&&!online?.ids.has(p.id)&&!saved.has(p.id))continue;
  if(p.journal){
   const name=p.journal;
   const issns=[...(Array.isArray(p.issns)?p.issns:[]),...(Array.isArray(p.journalIssns)?p.journalIssns:[])],c=byName.get(norm(name))||issns.map(x=>byISSN.get(norm(x).replace(/-/g,''))).find(Boolean);
   if(c)seenCatalog.add(c.name);
   if(!result.journals.has(name))result.journals.set(name,{name,count:0,date:'',keys:new Set()});
   const q=result.journals.get(name);
   q.count++;if(p.date>q.date)q.date=p.date;
   for(const phrase of [name,p.journalAbbrev,c?.abbr,c?.issn,...issns,...(c?.aliases||[])])if(phrase)q.keys.add(phrase);
  }
  for(const t of labelsFor(p))if(t){
   if(!result.topics.has(t))result.topics.set(t,{name:t,count:0,date:'',keys:new Set([t])});
   const q=result.topics.get(t);q.count++;if(p.date>q.date)q.date=p.date;
  }
 }
 for(const c of cat){
  if(c.name&&!seenCatalog.has(c.name)&&!result.journals.has(c.name))result.journals.set(c.name,{name:c.name,count:0,date:'',catalogOnly:true,keys:new Set([c.name,c.abbr,c.issn,...(c.aliases||[])].filter(Boolean))});
 }
 for(const t of Array.isArray(feed.catalog?.topics)?feed.catalog.topics:[]){
  const current=result.topics.get(t.name);
  if(current)for(const term of Array.isArray(t.terms)?t.terms:[])if(term)current.keys.add(term);
 }
 return result;
}

function facetPicker(key,label,example,help){
 const wire=key==='topics'?'topic':'journal';
 return `<details class="facetPanel" id="${wire}Facet"><summary><strong>${label}</strong><span id="${wire}Status">不限</span></summary>
  <p class="facetHelp" id="${wire}Help">${help}</p>
  <div class="facetSearch"><span aria-hidden="true">${ico('search')}</span><input id="${wire}Find" type="search" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" aria-controls="${wire}List" aria-describedby="${wire}Help" aria-label="${label}检索" autocomplete="off" placeholder="${example}"></div>
  <div class="facetPicks" id="${wire}Picks"></div>
  <div class="facetCaption" id="${wire}Caption" aria-live="polite"></div>
  <div class="facetOptions" role="listbox" aria-label="${label}候选" aria-multiselectable="true" id="${wire}List"></div>
 </details>`;
}

function setupPicker(key,meta,draft,updateDirty){
 const wire=key==='topics'?'topic':'journal';
 const pane=$('#'+wire+'Facet'),input=$('#'+wire+'Find'),list=$('#'+wire+'List'),picks=$('#'+wire+'Picks');
 const all=[...meta.values()];
 let displayed=[],active=-1;
 function mark(index){
  active=index;const box=[...list.querySelectorAll('[role=option]')];box.forEach((el,i)=>el.toggleAttribute('data-active',i===active));
  if(box[active]){
   input.setAttribute('aria-activedescendant',box[active].id);
   if(list.clientHeight>0){const t=box[active].offsetTop-list.offsetTop,b=t+box[active].offsetHeight;if(t<list.scrollTop)list.scrollTop=t;else if(b>list.scrollTop+list.clientHeight)list.scrollTop=b-list.clientHeight}
  }else input.removeAttribute('aria-activedescendant');
 }
 function render(){
  const q=norm(input.value).trim(),parts=q.split(/\s+/).filter(Boolean);
  const good=all.filter(x=>{
   if(!q&&x.catalogOnly)return false;
   const joined=norm([...x.keys].join(' '));
   const code=norm([...x.keys].filter(s=>/^\d[\d-]{6,8}[xX]?$/.test(s)).join(' ')).replace(/-/g,'');
   return parts.every(k=>joined.includes(k)||code.includes(k.replace(/-/g,'')));
  }).sort((a,b)=>key==='topics'?b.count-a.count||a.name.localeCompare(b.name):b.date.localeCompare(a.date)||b.count-a.count||a.name.localeCompare(b.name));
  displayed=good.slice(0,7);
  $('#'+wire+'Caption').textContent=q?good.length?`${good.length} 项匹配${good.length>7?' · 显示前 7 项，继续输入可缩小':''}`:'没有匹配项。索引找不到不代表期刊没有发文。':key==='topics'?'常用方向 · 依当前索引篇数':'最近收录 · 依发表或入库资料';
  const chosen=draft[key];
  $('#'+wire+'Status').textContent=chosen.length?'已选 '+chosen.length:'不限';
  picks.innerHTML=!chosen.length?'':chosen.map((v,i)=>`<button class="token" type="button" data-unpick="${i}" aria-label="移除 ${h(v)}">${h(v)} ${ico('x')}</button>`).join('')+'<button type="button" class="plainBtn" data-unpick="all">清除</button>';
  list.innerHTML=displayed.map((v,i)=>`<div role="option" id="${wire}Opt${i}" aria-selected="${chosen.includes(v.name)}" data-pick="${i}"><span>${h(v.name)}</span><small>${v.catalogOnly?'监测目录 · 0 篇':v.count+' 篇'}</small></div>`).join('');
  input.setAttribute('aria-expanded',pane.open&&!!displayed.length);
  mark(-1);
 }
 function pick(i){
  const choice=displayed[i]?.name;
  if(!choice)return;
  draft[key]=draft[key].includes(choice)?draft[key].filter(n=>n!==choice):[...draft[key],choice];
  render();mark(i);updateDirty();
 }
 pane.addEventListener('toggle',()=>{input.setAttribute('aria-expanded',pane.open&&!!displayed.length);if(!pane.open)mark(-1)});
 input.addEventListener('input',render);
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();
   if(displayed.length)mark(Math.max(0,Math.min(displayed.length-1,active<0?(e.key==='ArrowUp'?displayed.length-1:0):active+(e.key==='ArrowDown'?1:-1))));
  }
  if(e.key==='Enter'){e.preventDefault();if(active>=0)pick(active)}
  if(e.key==='Escape'&&active>=0){e.preventDefault();e.stopPropagation();mark(-1)}
 });
 list.addEventListener('mousedown',e=>e.preventDefault());
 list.addEventListener('click',e=>{const node=e.target.closest('[data-pick]');if(node)pick(Number(node.dataset.pick))});
 picks.addEventListener('click',e=>{
  const btn=e.target.closest('[data-unpick]');if(!btn)return;
  draft[key]=btn.dataset.unpick==='all'?[]:draft[key].filter((_,i)=>i!==Number(btn.dataset.unpick));
  render();updateDirty();input.focus({preventScroll:true});
 });
 return render;
}

function filterForm(){
 const box=$('#criteria');
 if(!box)return null;
 const form=new FormData(box),draft=box.filterDraft;
 return {...draft,kind:String(form.get('kind')||''),minJif:form.get('jifMode')==='missing'?'':String(form.get('minJif')||''),jifMode:String(form.get('jifMode')||''),keyword:String(form.get('keyword')||'').trim(),discovery:form.getAll('discovery'),
  ...Object.fromEntries(['direct','abstractOnly','oa','reported','unread'].map(k=>[k,form.has(k)]))};
}

function changeFilterBasis(basis){
 const form=$('#criteria');
 if(!form)return false;
 form.filterDraft.basis=basis;
 $$('#modeRow [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===basis)));
 form.dirtyUpdate();
 return true;
}

function filters(){
 const meta=facetsFromFeed();
 const discovery=['PubMed','Crossref','人工补录'];
 const monitored=Array.isArray(feed.catalog?.journals)?feed.catalog.journals.length:0;
 const draft={basis:mode,topics:[...f.topics],journals:[...f.journals]};
 let topicRender,journalRender;
 openPanel('筛选论文',`<div class="row" id="modeRow"></div>
 <div class="row" id="exportRow"><small id="shown">当前已应用结果 ${rows.length} 篇</small></div>
 <form id="criteria">
 <div class="typeCriteria">
 <label>文献类型<select name="kind">${['','研究论文','综述'].map(k=>`<option value="${k}" ${f.kind===k?'selected':''}>${k||'全部类型'}</option>`).join('')}</select></label>
 <label>最低 JIF<input type="number" min="0" max="9999" name="minJif" step="any" value="${h(f.minJif)}" placeholder="不限"></label>
 </div>
 <div class="typeCriteria jifCriteria"><label>指标范围<select name="jifMode">
 ${[['','按最低值筛选'],['keep','同时保留缺值'],['missing','仅看缺值'],['known','仅看有值'],['publisher','仅看官网值']].map(([id,label])=>`<option value="${id}" ${f.jifMode===id?'selected':''}>${label}</option>`).join('')}
 </select></label><p class="facetRules" id="jifPreview" aria-live="polite"></p></div>
 ${facetPicker('topics','研究主题','查找主题，例如 X-PDT','含研究方向、研究对象和给药途径。同组多选时匹配任意一个。')}
 ${facetPicker('journals','期刊','全文刊名、简称或 ISSN',`当前索引有 ${[...meta.journals.values()].filter(j=>!j.catalogOnly).length} 本已收录期刊；${monitored?`配置覆盖 ${monitored} 本重点监测刊。搜索可见尚未收录的监测刊，标为 0 篇。`:'监测目录和当前结果不同。'} 不选即不限期刊。`)}
 <details class="facetPanel" id="discoveryFacet"><summary><strong>收录路径</strong><span id="discoveryStatus">${f.discovery.length?'已选 '+f.discovery.length:'不限'}</span></summary>
 <p class="facetHelp">PubMed 和 Crossref 是数据库；人工补录由编辑加入索引。出版方原文是阅读入口，其他媒体的相关链接另计。</p>
 ${discovery.map(name=>`<label><input type="checkbox" name="discovery" value="${name}" ${f.discovery.includes(name)?'checked':''}> ${name}</label>`).join('')}
 </details>
 <details class="facetPanel" id="readingFacet"><summary><strong>阅读与报道</strong><span id="readingStatus">不限</span></summary>
 <label><input type="checkbox" name="abstractOnly" ${f.abstractOnly?'checked':''}> 仅看已保存作者摘要 <small class="criteriaHint">（不含在线即时读取和本机粘贴）</small></label>
 <label><input type="checkbox" name="reported" ${f.reported?'checked':''}> 有已核实报道 <small class="criteriaHint">（不含仅核关联）</small></label>
 <label><input type="checkbox" name="direct" ${f.direct?'checked':''}> 暂隐藏观察项</label>
 <label><input type="checkbox" name="oa" ${f.oa?'checked':''}> 有开放全文链接</label>
 <label><input type="checkbox" name="unread" ${f.unread?'checked':''}> 只看未读</label>
 </details>
 <details class="facetPanel" id="keywordFacet"><summary><strong>自定义关键词</strong><span id="keywordStatus">${f.keyword?'已设置':'不限'}</span></summary>
 <label class="facetHelp" for="facetKeyword">只匹配当前索引，不新增或修改后台采集范围。可用空格分隔关键词。</label>
 <input type="search" name="keyword" id="facetKeyword" maxlength="160" value="${h(f.keyword)}" autocomplete="off" placeholder="例如 纳米 混悬剂">
 <div id="facetWeb" hidden></div>
 </details>
 <details class="catalogHint" id="catalogHint"><summary>查看配置覆盖说明</summary>
 <p class="facetHelp">可筛期刊取自当前数据。重点监测刊是定时搜索配置，不代表完整期刊目录；数据库主题词搜索也能收录配置目录外的论文。</p>
 ${monitored?`<p class="facetHelp">当前配置 ${monitored} 本重点监测刊。可在上方期刊搜索框输入名称、简称或 ISSN 查询；尚未入库的刊物显示 0 篇，不代表该刊没有发文。</p>`:''}
 </details>
 <p id="filterDraftHint" class="facetHelp" hidden>筛选尚未应用。先应用再打开日期或导出。</p>
 <div class="btns"><button type="button" class="plainBtn" id="resetDraft">重置筛选</button><button type="button" class="boxbtn" data-action="close">取消</button><button type="submit" class="boxbtn primary">应用筛选</button></div></form>`);
 const box=$('#criteria');
 box.filterDraft=draft;
 $('#modeRow').append($('.modes'),$('#calMobile'));
 $('#exportRow').append($('#export'));
 const current=JSON.stringify(filterForm());
 const dirty=()=>{
  const live=filterForm();
  if(!live)return;
  box.elements.minJif.disabled=live.jifMode==='missing';
  if(box.elements.minJif.disabled)box.elements.minJif.value='';
  const candidates=basePapers({...f,...live}).filter(p=>weekly?(!week||periodStart(p[live.basis])===week)&&inReview(p,review)&&inSubset(p):live.basis!==mode||!f.date||p[mode]===f.date);
  const missing=candidates.filter(p=>!hasMetric(p.jif)).length;
  const kept=candidates.filter(p=>metricPass(p,live)).length;
  $('#jifPreview').textContent=`${weekly?'本期':'当前范围'} ${kept} / ${candidates.length} 篇符合条件。${missing} 篇缺值${missing?(metricPass({},live)?'，已保留':'，已排除'):''}。`;
  const changed=JSON.stringify(live)!==current;
  $('#filterDraftHint').hidden=!changed;
  $('#calMobile').disabled=changed;
  $('#export').disabled=changed||!rows.length;
  $('#discoveryStatus').textContent=live.discovery.length?'已选 '+live.discovery.length:'不限';
  const options=['direct','abstractOnly','oa','reported','unread'].filter(k=>live[k]).length;
  $('#readingStatus').textContent=options?'已选 '+options:'不限';
  $('#keywordStatus').textContent=live.keyword?'已设置':'不限';
  const out=$('#facetWeb'),q=encodeURIComponent(live.keyword);
  out.hidden=!live.keyword;
  out.innerHTML=live.keyword?`<p class="facetHelp">要查当前索引以外的论文？以下入口会在点击后把此处关键词交给相应数据库。</p><div class="detailsLinks">
  ${links('在 PubMed 搜索 '+ico('up'),'https://pubmed.ncbi.nlm.nih.gov/?term='+q,'ext')}
  ${links('在 Crossref 搜索 '+ico('up'),'https://search.crossref.org/?q='+q,'ext')}</div>`:'';
 };
 box.dirtyUpdate=dirty;
 topicRender=setupPicker('topics',meta.topics,draft,dirty);
 journalRender=setupPicker('journals',meta.journals,draft,dirty);
 topicRender();journalRender();dirty();
 box.addEventListener('change',dirty);box.addEventListener('input',dirty);
 $('#resetDraft').onclick=()=>{
  draft.topics=[];draft.journals=[];box.elements.kind.value='';box.elements.minJif.value='';box.elements.jifMode.value='';
  box.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=false);
  ['#facetKeyword','#topicFind','#journalFind'].forEach(id=>$(id).value='');
  changeFilterBasis('date');topicRender();journalRender();dirty();
 };
 box.onsubmit=e=>{
  e.preventDefault();
  const state=filterForm();
  if(JSON.stringify(f.journals)!==JSON.stringify(state.journals)){if(online?.journal)endSearch();f.journalLabel='';f.issn=''}
  for(const name of ['kind','minJif','jifMode','topics','journals','keyword','discovery','direct','abstractOnly','oa','reported','unread'])f[name]=state[name];
  if(state.basis!==mode){mode=state.basis;prefs.basis=mode;f.date='';month='';week='';rangeAnchor='';persist()}
  closePanel();refresh(true);
 };
}


function empty(){
 if(!online&&f.mine&&labs.length){
  const statuses=[...labPages.values()];
  if(statuses.some(x=>x.busy))return '<div class="empty" role="status">正在查询课题组近期论文…</div>';
  if(statuses.some(x=>x.failed))return '<div class="empty">部分课题组暂未取得结果，可点组名重试。</div>';
 }
 if(weekly&&periodRows.length&&(review!=='all'||subset))return '<div class="empty"><h3>本期没有符合当前选择的论文</h3><button class="boxbtn" data-action="clearReview">查看本期全部</button></div>';
 if(online){
  const busy=online.providers.some(x=>x.busy),failed=online.providers.some(x=>x.failure);
  const pending=online.providers.some(x=>!x.done);
  const msg=busy?'正在检索论文…':failed?'有数据库未能返回结果':online.ids.size?'当前筛选条件下没有论文':pending?'这批结果中没有匹配论文':'未找到匹配论文';
  return '<div class="empty"><h3>'+msg+'</h3><p>'+(busy?'正在按发表日期合并结果。':pending?'可继续加载或重试，建议使用英文关键词。':'可调整发表年份、筛选条件或改用英文关键词。')+'</p></div>';
 }
 if(!papers.length)return `<div class="empty">${ico('radio')}<h3>暂无可展示的论文</h3><p>${window.UMBRELLA_FEED?'请查看最近一次索引的更新状态。':'请确保 data/feed.js 与网页一起解压或部署。'}</p><button class="boxbtn" data-action="sources">信源状态</button></div>`;
 const noSaved=view==='saved'&&!papers.some(p=>saved.has(p.id));
 const query=[f.search,f.keyword].filter(Boolean).join(' ').trim();
 const external=view==='all'&&query?`<div class="outside"><p>按回车可在本站时间线查看联网结果，也可直接前往数据库。</p>
  ${links('查 PubMed ↗','https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(query),'ext')}
  ${links('查 Crossref ↗','https://search.crossref.org/?q='+encodeURIComponent(query),'ext')}</div>`:'';
 return `<div class="empty">${ico(noSaved?'bookmark':'search')}<h3>${noSaved?'没有可显示的收藏':f.date?'当前条件下这一天暂无记录':'未找到匹配论文'}</h3><p>${noSaved?'在时间线里点击书签，可把本期索引中的论文留在这里。':f.date&&mode==='date'?'可用「补查当天」查 PubMed 和 Crossref，也可清除筛选。站内没有记录不代表当天没有发表。':'可以减少筛选条件或改用更短的关键词。'}</p><button class="boxbtn" ${noSaved?'data-view="all"':'data-action="reset"'}>${noSaved?'返回时间线':'清除筛选'}</button>${external}</div>`;
}
// The search corpus is local. Rebuild only a paper whose translation was filled in.
let searchCache=new WeakMap();
function norm(s){return String(s).normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d]/g,'').replace(/[‐‑‒–—−]/g,'-')}
function corpus(p){
 if(!searchCache.has(p))searchCache.set(p,norm([p.title,p.titleZh,p.abstract,p.abstractZh,p.journal,p.type,p.doi,p.pmid,p.url,p.note,...D.labels(p),p.journalAbbrev,...(p.journalIssns||[]),...p.authors,...p.sources.map(s=>s.name),...p.reports.flatMap(r=>[r.title,r.name])].join(' ')));
 return searchCache.get(p);
}
function basePapers(f){
 const q=online?'':f.search;
 const alternatives=groups([q,englishQuery(q)]);
 if(!alternatives.length)alternatives.push('');
 const terms=alternatives.map(x=>norm(x+' '+f.keyword).trim().split(/\s+/).filter(Boolean));
 return papers.filter(p=>
  (online?online.ids.has(p.id):!p.remote||saved.has(p.id)||f.mine&&labIds.has(p.id))&&
  (view!=='saved'||saved.has(p.id))&&
  (!f.mine||labIds.has(p.id)||followed(p)||journalBook.follows(p))&&
  (!f.followedJournals||journalBook.follows(p))&&
  (!f.since||sinceLast(p))&&
  (!f.folder||noteFor(p).folder===f.folder)&&
  (!f.kind||D.kind(p)===f.kind)&&
  (!f.archiveOnly||!p.quick&&!p.remote)&&
  (!f.localOnly||p.quick)&&
  (!f.unread||!read.has(p.id))&&
  (!f.direct||p.scope!=='观察')&&
  (!f.abstractOnly||hasAuthorAbstract(p))&&
  (!f.reported||reportCount(p)>0)&&
  (!f.oa||safe(p.oaUrl))&&
  (online?.journal||!f.journals.length||f.journals.includes(p.journal))&&
  (!f.topics.length||labelsFor(p).some(t=>f.topics.includes(t)))&&
  (!f.phrase||titlePhrases(p).has(f.phrase))&&
  (!f.newsOnly||relatedNews(p).length>0||reportCount(p)>0)&&
  (!f.discovery.length||(p.discovery||[]).some(n=>f.discovery.includes(n)))&&
  terms.some(group=>group.every(t=>corpus(p).includes(t)||view==='saved'&&norm(noteFor(p).note+' '+noteFor(p).folder).includes(t)))
 );
}
function filterPapers(){
 matching=basePapers(f).filter(p=>metricPass(p,f)).sort((a,b)=>date(b).localeCompare(date(a))||
  (mode==='firstSeen'&&((Date.parse(b.firstSeenAt)||0)-(Date.parse(a.firstSeenAt)||0)))||
  reportCount(b)-reportCount(a));
}
function paintControls(){
 paintShelves();weekSummary();

 $$('nav [data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $$('[data-basis]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.basis===mode));
 $('#modeHelp').hidden=mode==='date';

 const n=f.topics.length+(f.journalLabel?1:f.journals.length)+f.discovery.length+Number(!!f.kind)+Number(!!f.minJif)+Number(!!f.jifMode)+['localOnly','keyword','unread','reported','oa','direct','abstractOnly'].filter(k=>f[k]).length;
 $('#filterCount').hidden=!n;$('#filterCount').textContent=n;
 const labels={journalLabel:f.journalLabel,followedJournals:'关注期刊',folder:'文件夹 · '+f.folder,kind:f.kind,minJif:'JIF ≥ '+f.minJif,jifMode:({keep:'含 JIF 缺值',missing:'仅 JIF 缺值',known:'有 JIF',publisher:'JIF 仅官网'})[f.jifMode],phrase:f.phrase?'题名含 '+f.phrase:'',newsOnly:'有相关报道',archiveOnly:'仅全站收录',localOnly:'本机补充',abstractOnly:'仅看站内有作者摘要',direct:'已隐藏观察项',unread:'只看未读',reported:'有已核实报道',oa:'开放全文',date:f.date,keyword:f.keyword?'关键词：'+f.keyword:''};
 let bits=Object.keys(labels).filter(k=>f[k]).map(k=>`<button class="token" data-clear="${k}" aria-label="取消筛选：${h(labels[k])}">${h(labels[k])} ${ico('x')}</button>`).join('');
 for(const k of ['topics','journals','discovery'])if(k!=='journals'||!f.journalLabel)bits+=f[k].map((item,i)=>`<button class="token" type="button" data-clear-list="${k}" data-index="${i}" aria-label="取消筛选：${h(item)}">${h(item)} ${ico('x')}</button>`).join('');
 if(bits || n>1)bits+='<button class="reset" data-action="reset">清除全部</button>';
 if(!online&&f.date&&mode==='date'&&view==='all'){
  bits+=`<button class="lookupDay" data-action="lookupDay" ${checking?'disabled':''}>${checking?'查询中…':'补查当天'}</button>`;
  if(lastCheck?.day===f.date&&!checking){
   const state=lastCheck.sources.every(s=>s.status==='error')?'查询失败，请稍后重试':`匹配 ${lastCheck.matched} 篇，新增 ${lastCheck.ids.length} 篇`+(lastCheck.sources.some(s=>s.status!=='ok')?'，仅部分完成':'');
   bits+=`<small class="dayFeedback" role="status">${h(state)}</small>`;
  }
 }
 if((bits||f.search||f.mine||view==='saved')&&!online)bits+=`<small class="matchCount">${rows.length} 篇</small>`;

 $('#applied').innerHTML=bits;$('#applied').hidden=!bits;
 $('#exportVisible').disabled=$('#export').disabled=!rows.length;
}
function reduced(){
 return prefs.still||matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function stopInterfaceMotion(){
 if(!reduced())return;
 for(const el of [main,$('#week'),...$$('.paper,.detail,.dayBody')]){
  el.getAnimations?.().forEach(anim=>anim.finish());
 }
}
function scrollTopOf(el){
 if(el.getBoundingClientRect().top<$('.toolbar').getBoundingClientRect().bottom-8)
  el.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
}
function refresh(jump=false,keep=false,movement='preserve'){
 resolveNewJournals();
 if(online&&online.raw!==f.search)endSearch();
 if(!online&&!f.search&&document.activeElement!==search)$('#queryOptions').hidden=true;
 const rangeTransition=movement==='range'||movement==='range-target';
 const frame=jump?captureViewport(movement==='preserve'||rangeTransition):null;
 if(!keep)page=1;
 filterPapers();
 if(f.date)month=monthOf(f.date);
 const target=rangeTransition&&(frame?.states[0]&&papers[Number(frame.states[0].id)]);
 if(movement==='range-target'&&target&&frame)frame.preserve=true;
 draw(target);paintControls();displaySearch();syncTail();scheduleTranslations();
 const held=frame&&animateViewport(frame,movement==='older'?-1:1,movement==='older'||movement==='newer');
 if(jump&&!held&&document.activeElement!==search&&!modal.open)scrollTopOf($('#week').hidden?main:$('#week'));
 if(jump&&!held&&document.activeElement===search&&$('.reading').getBoundingClientRect().top<0)window.scrollTo(0,0);
}
function saveFile(name,content,mime='application/json'){
 const url=URL.createObjectURL(new Blob([content],{type:mime}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function ris(){
 const one=(k,v)=>v?k+'  - '+String(v).replace(/[\r\n]+/g,' ')+'\r\n':'';
 const items=rows.map(p=>one('TY','JOUR')+one('TI',p.title)+p.authors.map(a=>one('AU',a)).join('')+one('JO',p.journal)+one('PY',p.date?.slice(0,4))+one('DA',p.date?.replace(/-/g,'/'))+one('DO',p.doi)+one('UR',safe(p.url))+one('AB',p.abstractOriginalOnly===true?'':p.abstract)+p.topics.map(t=>one('KW',t)).join('')+'ER  - \r\n');
 saveFile('Umbrella-'+today+'.ris',items.join('\r\n'),'application/x-research-info-systems;charset=utf-8');
 tell('已生成 '+items.length+' 条 RIS 题录');
}
$('#restore').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  if(file.size>10000000)throw Error();
  const db=JSON.parse(await file.text());
  if(db.app!=='umbrella-v1'||![db.saved,db.read].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<512)))throw Error();
  db.saved.forEach(x=>saved.add(x));db.read.forEach(x=>read.add(x));
  const imported=D.clean(db.follows),old=D.clean(prefs.follows);
  prefs.follows=D.clean({topics:[...old.topics,...imported.topics],keywords:[...old.keywords,...imported.keywords]});followed=D.compile(prefs.follows);
  prefs.followedJournals=groups([...ids(prefs.followedJournals),...ids(db.followedJournals)]).filter(x=>x.length<=512);
  journalBook.setFollowed(prefs.followedJournals);
  prefs.library??={};
  for(const id of db.saved){
   const x=db.library?.[id];
   if(x&&typeof x.folder==='string'&&typeof x.note==='string'&&/^(doi:|pmid:)/.test(id)&&!prefs.library[id])
    prefs.library[id]={folder:x.folder.slice(0,64),note:x.note.slice(0,4000)};
  }
  persist();closePanel();refresh(false,true);tell('已合并收藏和已读记录');
 }catch{closePanel();tell('无法导入，请选择从本站导出的 JSON 记录（10 MB 内）')}
};
async function copy(text){
 try{
  await navigator.clipboard.writeText(text);tell('已复制');
 }catch{
  openPanel('手动复制','<p>浏览器未开放剪贴板，请复制以下内容。</p><textarea id="manual" rows="8" aria-label="待复制内容" readonly>'+h(text)+'</textarea>');
  $('#manual').select();
 }
}

// Preserve source paragraphs and all source characters. Long, unbroken blocks
// are wrapped only at sentence boundaries; copying always uses the raw field.
function abstractParagraphs(value,isZh,cls="abText",noTranslate=false){
 const lang=isZh?'zh-CN':'en';
 const paragraphs=[],threshold=isZh?115:380;
 for(const part of value.split(/\r?\n/)){
  if(!part.trim())continue;
  if(!Intl.Segmenter||part.length<threshold*1.6){paragraphs.push(part);continue}
  const segments=new Intl.Segmenter(lang,{granularity:'sentence'});
  let chunk='',seen=0;
  for(const s of segments.segment(part)){
   chunk+=s.segment;seen+=s.segment.length;
   if(chunk.length>=threshold&&part.length-seen>=threshold*.48){
    paragraphs.push(chunk);chunk='';
   }
  }
  if(chunk)paragraphs.push(chunk);
 }
 return `<div class="${cls}" lang="${lang}" ${noTranslate?'translate="no"':''}>${paragraphs.map(x=>`<p>${h(x)}</p>`).join('')}</div>`;
}
function reportCoverage(p){
 const reprints=verifiedReports(p).length-reportCount(p);
 const doi=String(p.doi||'').trim();
 const hasDoi=/^10\.\d{4,9}\/\S{1,180}$/i.test(doi);
 const title=p.title||p.titleZh||'';
 const q=(hasDoi?doi:String(title)).replace(/["\x00-\x1f]/g,' ').trim().slice(0,165);
 const searchUrl=scope=>'https://www.bing.com/search?q='+encodeURIComponent('"'+q+'" site:'+scope);
 const openLink=(scope,name)=>links(name+' '+ico('up'),searchUrl(scope),'ext');
 return `<details class="coverage">
 <summary>更多报道与覆盖说明</summary>
 <p class="credit">公开新闻按论文标识符自动关联，已确认的独立报道单独计数。同稿转载只计一次。${reprints?`有 ${reprints} 条同稿链接未重复计数。`:""} 未列报道不代表没有。</p>
 ${q?`<p class="credit">下列入口仅检索公开网页，搜索结果未经核对。主动点击后，公开${hasDoi?' DOI ':'题名'}才会发送给必应。</p>
 <div class="detailsLinks">${openLink('x-mol.com','搜索 X-MOL')}${openLink('mp.weixin.qq.com','搜索公开微信公众号')}</div>`:''}
 </details>`;
}

const associations=new Map();
for(const link of feed.autoCoverage?.links||[]){
 const key=canonicalIdentity(link);
 if(key&&safe(link.url)&&link.title){
  if(!associations.has(key))associations.set(key,[]);
  associations.get(key).push(link);
 }
}
function relatedNews(p){return associations.get(canonicalIdentity(p))||[]}
function newsList(items){
 return `<ul class="reportList autoNews">${items.map(r=>`<li>${links(`<small>${h(r.name)}　${h(r.date||'')} · ${r.matchedBy==='pmid'?'PMID':'DOI'} 对应</small><span>${h(r.title)} ${ico('up')}</span>`,r.url,'reportTitle')}</li>`).join('')}</ul>`;
}
function reports(p){
 const list=distinct(p.reports), count=reportCount(p), related=list.length-verifiedReports(p).length;
 const verified=list.length?`<div class="cap"><strong>相关报道 · ${count} 条${related?`　另有 ${related} 条相关入口`:''}</strong></div>
  <ul class="reportList">${list.map(r=>`<li>${links(`<small>${h(r.name)}${r.date?'　'+h(r.date):''}${['原发','转载','机构通报','出版方推介','转述','仅核关联','未判定'].includes(r.kind)?'　'+h(r.kind):''}</small><span>${h(r.title||r.name)} ${ico('up')}</span>`,r.url,'reportTitle')}</li>`).join('')}</ul>`:
  `<div class="cap"><strong>相关报道</strong></div><p class="credit">本站暂无这篇论文的已核实报道。</p>`;
 const autoLinks=relatedNews(p);
 return `<section class="reportCoverage">${autoLinks.length?`<div class="cap"><strong>自动关联的报道 · ${autoLinks.length} 条</strong></div>${newsList(autoLinks)}<p class="credit">报道中包含本论文的标识符。链接供延伸阅读，未计入独立报道数。</p>`:''}${list.length?verified:''}${reportCoverage(p)}</section>`;
}

function readingClues(p){
 const g=p.autoGuide,allowed=['https://creativecommons.org/licenses/by/4.0/','https://creativecommons.org/publicdomain/zero/1.0/'];
 const source=safe(g?.sourceUrl);
 if(p.abstractOriginalOnly===true||String(p.note||'').trim()||!p.abstract||!p.abstractRights||!allowed.includes(p.licenseUrl)||!g||
    g.review!=='automatic-unreviewed'||!source||!source.startsWith('https://')||source!==safe(p.abstractUrl||p.url)||
    !g.generatedAt||!Number.isFinite(Date.parse(g.generatedAt))||!Array.isArray(g.insights))return '';
 const clean=v=>typeof v==='string'&&v.trim()&&v.length<=170;
 const clues=g.insights.filter(x=>x&&clean(x.label)&&clean(x.text)).slice(0,4);
 if(clues.length<2)return '';
 return `<details class="editorBrief autoBrief">
 <summary>自动阅读线索 <span class="pending">待核</span></summary>
 <p class="credit">从本篇许可摘要自动标出的阅读提示，未经人工核对；不是摘要译文，也不等于作者已证实的结论。</p>
 <ul class="clues">${clues.map(x=>`<li><strong>${h(x.label)}</strong>${/^摘要第 \d{1,3} 句$/.test(x.evidence||'')?` <small>${h(x.evidence)}</small>`:''}<p>${h(x.text)}</p></li>`).join('')}</ul>
 <p class="credit">${links('打开摘要来源 '+ico('up'),source,'ext')} <span>${clean(g.method)?h(g.method)+' · ':''}生成于 ${formatTime(g.generatedAt)}（北京时间）</span></p>
 </details>`;
}


function shownAbstract(p,j){
 if(!p.abstract||!auto||original.has(j))return p.abstract;
 return p.abstractZh||onDeviceText(j)||p.abstract;
}
function originalLookup(p){
 const q=p.abstractOriginalLookup;
 const pmid=String(q?.pmid||'');
 const doi=String(p.doi||'').trim().toLowerCase();
 if(!q||!(/^[1-9][0-9]{0,9}$/).test(pmid)||String(p.pmid||'')!==pmid||
    !(/^10\.\d{4,9}\/\S{1,240}$/i).test(doi)||!safe(q.licenseProof)||!safe(q.sourceUrl)||
    q.licenseUrl!=='https://creativecommons.org/licenses/by-nc-nd/4.0/'||
    typeof q.attribution!=='string'||q.attribution.length<8||q.attribution.length>400)return null;
 const canonical='https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/';
 if(q.sourceUrl!==canonical&&q.sourceUrl!==canonical+'#abstract')return null;
 try{
  const proof=new URL(q.licenseProof);
  if(proof.protocol!=='https:'||proof.username||proof.password)return null;
 }catch{return null}
 return q;
}
const onlineOriginals=new Map(),onlinePending=new Set();
function loadControl(p){
 const q=originalLookup(p);
 if(!q)return '';
 const live=onlinePending.has(p.id),fail=onlineOriginals.get(p.id)==='error';
 return `<details class="lookupTrial" ${live||fail?"open":""}><summary>试验：尝试加载英文原文</summary><span class="lookupLine"><button class="plainBtn" type="button" data-action="loadOriginal" ${live?'disabled':''}>${live?'正在读取…':fail?'重试读取 PubMed 原摘要':'个人非商业阅读：加载英文原摘要'}</button>
 <small>${fail?'未能读取；可点原文查看，或粘贴到本机。':'仅供个人非商业阅读。点击只向 PubMed 发送公开 PMID；中文模式仅在本机翻译。'}</small></span></details>`;
}
function onlineReadingBlock(entry,q,j){
 const p=papers[j],local=onDeviceText(j);
 return `<section class="readingLead" data-reading="lookup" translate="no">
 <div class="cap"><strong>${local?'中文摘要（本机机译）':'英文原摘要'}</strong>${localSwitch(j)}</div>
 ${abstractParagraphs(local||abstractSource(p,j)||entry.map(e=>e.text).join('\n'),!!local,'abText',true)}${translationNote(p,j)}
 <p class="credit">${h(q.attribution||'摘要来自 PubMed。')} ${links('原始出处',q.sourceUrl,'ext')} ${links('许可说明',q.licenseProof,'ext')} · 仅供本次个人非商业阅读，译文只在浏览器内生成。</p>
 </section>`;
}
async function loadOriginal(j){
 const p=papers[j],q=originalLookup(p);
 if(!q||hasAuthorAbstract(p)||onlinePending.has(p.id))return;
 onlinePending.add(p.id);refreshPrivateLead(j);
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),11000);
 try{
  const query=new URLSearchParams({db:'pubmed',id:q.pmid,retmode:'xml',tool:'UmbrellaReader'});
  const r=await fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?'+query,{signal:ctl.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'});
  if(!r.ok||Number(r.headers.get('content-length'))>600000)throw Error();
  const raw=await r.text();
  if(raw.length>600000)throw Error();
  const xml=new DOMParser().parseFromString(raw,'application/xml');
  const row=[...xml.querySelectorAll('PubmedArticle > MedlineCitation')].find(el=>el.querySelector(':scope > PMID')?.textContent?.trim()===q.pmid);
  const item=row?.closest('PubmedArticle');
  const ids=[...(item?.querySelectorAll('ArticleId[IdType="doi"],ELocationID[EIdType="doi"]')||[])];
  const doi=String(p.doi).trim().toLowerCase();
  if(!ids.some(x=>x.textContent.trim().toLowerCase()===doi))throw Error("Unexpected scholarly DOI");
  const entries=[...(row?.querySelectorAll(':scope > Article > Abstract > AbstractText')||[])].map(el=>({label:el.getAttribute('Label'),text:el.textContent}));
  if(!entries.length||!entries.some(x=>x.text.trim())||entries.reduce((n,x)=>n+x.text.length,0)>20000)throw Error();
  onlineOriginals.set(p.id,entries);
 }catch{onlineOriginals.set(p.id,'error')}
 finally{
  clearTimeout(timer);onlinePending.delete(p.id);
  if(!opened.has(j)){onlineOriginals.delete(p.id);return}
  refreshPrivateLead(j);translateHere(j);
  if(onlineOriginals.get(p.id)==='error')tell('未能读取 PubMed 原摘要，可查看原文或粘贴到本机');
 }
}


// Transient texts and translations stay in memory only while the card is open.
const readingSessions=new Map(),abstractRequests=new Map(),localAbstracts=new Map();
function abstractSource(p,j){
 if(!p||p.abstractZh)return '';
 const own=privateAbstracts.get(keyForPrivateAbstract(p))?.text;
 const linked=onlineOriginals.get(p.id);
 const read=Array.isArray(linked)?linked.map(e=>[e.label,e.text].filter(Boolean).join(' ')).join('\n'):'';
 const text=own||read||readingSessions.get(j)?.item?.text||p.abstract||'';
 // A translated reading aid stays in this tab. Never put it in the public archive.
 if(!text||chinese(text)||!/[a-z]{3}/i.test(text))return '';
 if(!own&&!read&&p.language&&!['en','eng'].includes(p.language)&&!/\b(the|of|with|and|were|was)\b/i.test(text))return '';
 return text;
}
function onDeviceText(j){
 return auto&&!original.has(j)&&localAbstracts.get(j)?.zh||'';
}
function localSwitch(j){
 return auto&&localAbstracts.get(j)?.zh?`<button type="button" class="plainBtn" data-action="bilingual">${onDeviceText(j)?'查看英文原摘要':'切回中文译文'}</button>`:'';
}
function translationNote(p,j){
 if(!auto||!abstractSource(p,j)||original.has(j))return '';
 const job=localAbstracts.get(j);
 if(job?.busy)return `<p class="credit" role="status">${h(job.label||'正在本机翻译摘要…')}</p>`;
 if(!job)return '';
 if(!job.zh)return `<p class="credit" role="status">本次未显示完整译文，${h(job.issue||'语言包加载失败')}。<button type="button" class="plainBtn" data-action="retryAbstract">重试本机翻译</button></p>`;
 const warnings=job.flags||[];
 return `<p class="credit" role="status">${job.backup?'本站语言包':'浏览器'} · 仅本机机译${warnings.length?' · '+warnings.length+' 处需对照原文':''}</p>`+
 warnings.map(({issue,src})=>`<p class="credit readerCaution"><strong>${h(issue)}</strong> <span lang="en" translate="no">${h(src)}</span></p>`).join('');
}
async function mountMt(dir){
 const pair={from:'en',to:'zh'},worker=new Worker(dir+'translator-worker.js');
 const jobs=new Map();
 let seq=0;
 const run=(name,args,transfer=[])=>new Promise((resolve,reject)=>{
  const id=++seq;
  const timer=setTimeout(()=>{jobs.delete(id);reject(Error('模型响应超时'))},30000);
  jobs.set(id,({error,result})=>{clearTimeout(timer);error?reject(Error(error.message)):resolve(result)});
  worker.postMessage({name,args,id},transfer);
 });
 worker.onmessage=({data})=>{jobs.get(data.id)?.(data);jobs.delete(data.id)};
 worker.onerror=e=>{for(const fn of jobs.values())fn({error:e});jobs.clear()};
 try{
  const get=async key=>{
   for(let i=0;i<3;i++)try{
    const r=await fetch(dir+key,{credentials:'omit',cache:i?'reload':'force-cache',signal:AbortSignal.timeout(90000)});
    if(!r.ok)throw Error();
    return await r.arrayBuffer();
   }catch(e){if(i===2)throw e}
  };
  const parts=async (key,size,hash)=>{
   const out=new Uint8Array(size);
   let pos=0;
   await Promise.all(Array.from({length:5},async()=>{
    while(pos<size){
     const offset=pos;pos+=2000000;
     const data=await get(key+'-'+offset/2000000+'.bin');
     out.set(new Uint8Array(data),offset);
     done++;
     for(const [id,job] of localAbstracts)if(job.busy&&job.label?.includes('语言包')){
      const el=document.querySelector('#ab'+id+' .readingLead [role=status]');
      if(el)el.textContent='正在加载本机翻译语言包 · '+Math.floor(done/26*100)+'%';
     }
    }
   }));
   const digest=await crypto.subtle.digest('SHA-256',out);
   if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')!==hash)throw Error();
   return out.buffer;
  };
  let done=0;
  const [model,shortlist,src,trg]=await Promise.all([parts('model',43849787,'4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c'),parts('lex',6506248,'4a5e5827788060f1d718a8132b69440929387514a045796e9b77f935db68c055'),get('srcvocab'),get('trgvocab'),run('initialize',[{cacheSize:0}])]);
  await run('loadTranslationModel',[pair,{model,shortlist,vocabs:[src,trg]}],[model,shortlist,src,trg]);
  return {translate:async text=>(await run('translate',[{models:[pair],texts:[{text,html:false,qualityScores:false}]}]))[0].target.text,close:()=>worker.terminate()};
 }catch(e){worker.terminate();throw e}
}
let mtLoading=null,mtIdle=0;
function readingEngine(){
 if(!mtLoading){
  mtLoading=mountMt('./mt-2.2/').catch(e=>{mtLoading=null;throw e});
 }
 clearTimeout(mtIdle);
 mtIdle=setTimeout(()=>{
  const idle=mtLoading;mtLoading=null;idle?.then(m=>m.close(),()=>{});
 },5*60*1000);
 return mtLoading;
}
function readerChunks(src){
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'sentence'}):null;
 const result=[];
 for(const para of src.split(/\n+/).filter(x=>x.trim())){
  const sentences=segmenter?Array.from(segmenter.segment(para),s=>s.segment):para.split(/(?<=[.?!])\s+(?=[A-Z])/);
  let current='';
  for(const sentence of sentences){
   if(current&&current.length+sentence.length>390){result.push(current.trim());current=''}
   current+=sentence+' ';
  }
  if(current.trim())result.push(current.trim());
 }
 return result;
}
async function protectedReading(model,src){
 const text=flat(src).replace(/\bisch(a?)emia\/reperfusion\b/gi,'ischemia reperfusion'),spans=termHits(text);
 const pattern=/(?:[<>≤≥±]=?\s*)?\b\d+(?:\.\d+)?(?:\s*(?:%|(?:[munμk]?g|mL|μL|mM|nM|μM|mmol|mol|nm|μm|h|min|days?)(?:\/(?:kg|mL|L|g|day))?(?![A-Za-z])))?|\b[A-Z]{2,}\d*[a-z]?\b/g;
 for(const m of text.matchAll(pattern)){
  if(!spans.some(t=>m.index<t.index+t.word.length&&m.index+m[0].length>t.index))spans.push({index:m.index,word:m[0],choices:[m[0]]});
 }
 if(!spans.length||spans.length>24||/ZTX/i.test(text))return '';
 let input='',pos=0;
 spans.sort((a,b)=>a.index-b.index);
 for(const [i,t] of spans.entries()){
  input+=text.slice(pos,t.index)+'ZTX'+String.fromCharCode(65+i);
  pos=t.index+t.word.length;
 }
 let translated=await model.translate(input+text.slice(pos));
 for(const [i,t] of spans.entries()){
  const tag='ZTX'+String.fromCharCode(65+i);
  if(translated.split(tag).length!==2)return '';
  translated=translated.replace(tag,t.choices[0]);
 }
 return /ZTX|�/.test(translated)?'':translated;
}
function screenDraft(src,zh){
 if(!zh||!/\p{Script=Han}/u.test(zh)||/�|⟦|⟧/.test(zh))return '未得到完整中文';
 return window.validateReadingQuantities(src,zh)||window.validateAbstractTranslation(src,zh)||domainIssue(src,zh);
}
async function translateHere(j){
 const src=abstractSource(papers[j],j);
 if(!auto||!opened.has(j)||!src||localAbstracts.has(j))return;
 const job={busy:true,flags:[]};
 localAbstracts.set(j,job);
 const active=()=>localAbstracts.get(j)===job&&opened.has(j)&&auto;
 renderLookup(j);
 try{
  if(!engine&&window.Translator)await Promise.race([checkTranslator(false,true),new Promise(r=>setTimeout(r,2800))]);
  const parts=readerChunks(src),result=[];
  let model,unavailable=false;
  for(const [n,block] of parts.entries()){
   if(!active())return;
   let zh='',issue='',usedNative=false;
   if(engine){
    try{
     const draft=await Promise.race([localDraft(block,screenDraft),new Promise((_,fail)=>setTimeout(()=>fail(Error()),9000))]);
     zh=draft.result;issue=draft.issue;usedNative=true;
    }catch{}
   }
   if((!zh||issue)&&!unavailable){
    try{
     if(!model){
      job.label='正在准备本机翻译，首次加载语言包约 57 MB…';renderLookup(j);
      model=await readingEngine();
      job.label='正在逐段翻译摘要…';if(active())renderLookup(j);
     }
     if(!active())return;
     let candidate=await model.translate(block);
     let problem=screenDraft(block,candidate);
     if(problem||/\bisch(a?)emia\/reperfusion\b/i.test(block)){
      const retry=await protectedReading(model,block);
      const next=screenDraft(block,retry);
      if(retry&&(!next||(window.validateReadingQuantities(block,candidate)&&!window.validateReadingQuantities(block,retry)))){
       candidate=retry;problem=next;
      }
     }
     if(!problem||!zh||problem!=='未得到完整中文'&&!window.validateReadingQuantities(block,candidate)){
      zh=candidate;issue=problem;usedNative=false;
     }
    }catch{unavailable=true}
   }
   if(!active())return;
   if(!usedNative&&zh)job.backup=true;
   if(!zh||issue==='未得到完整中文'){
    job.flags.push({issue:'本段未得到完整中文',src:block});
    result.push(block);continue;
   }
   if(issue){
    const risk=window.validateReadingQuantities(block,zh)||issue;
    if(/数值|单位|百分比|数据不对应|比较符/.test(risk)){
     // Keep the interpretation but never present corrupted measurements as results.
     zh=zh.replace(/[<>≤≥±]?\s*\d+(?:[.,]\d+)*(?:\s*%)?/g,'〔见原文〕');
    }
    if(/否定|方向|反向/.test(risk))zh='【方向或否定词存疑】'+zh;
    job.flags.push({issue:risk+ (zh.includes('〔见原文〕')?'，未显示可疑数值':'，请对照该段'),src:block});
   }
   result.push(zh.trim());
   if(n<parts.length-1&&result.some(t=>/\p{Script=Han}/u.test(t))){
    job.zh=result.join('\n\n');job.label=`正在本机翻译 · ${n+1} / ${parts.length} 段`;
    if(!original.has(j))renderLookup(j);
   }
  }
  if(result.some(t=>/\p{Script=Han}/u.test(t)))job.zh=result.join('\n\n');
  else job.issue='本机引擎暂不可用，已保留原文';
 }catch{job.issue='本机语言包暂时不可用'}
 finally{
  job.busy=false;
  if(localAbstracts.get(j)===job&&!auto)localAbstracts.delete(j);
  if(opened.has(j))renderLookup(j);
 }
}
function canLookUp(p){
 return !!(typeof window.readPublicAbstract==='function'&&canonicalIdentity(p)&&
  (feed.mode!=='seed'||p.quick||p.remote)&&!hasAuthorAbstract(p)&&!p.abstractOriginalOnly&&
  !originalLookup(p)&&!privateAbstracts.has(keyForPrivateAbstract(p)));
}
function endLookup(j){
 const current=abstractRequests.get(j);
 if(current){abstractRequests.delete(j);current.abort()}
 readingSessions.delete(j);localAbstracts.delete(j);original.delete(j);onlineOriginals.delete(papers[j]?.id);
}
function renderLookup(j){
 const p=papers[j],box=$('#ab'+j);
 if(!opened.has(j)||!box?.isConnected)return;
 const anchor=box.querySelector('.readingLead');
 if(!anchor)return;
 const pm=p.pmid?'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(p.pmid)+'/':'';
 const replacedFocus=anchor.contains(document.activeElement);
 anchor.outerHTML=readingLead(p,j,pm);
 if(replacedFocus)box.querySelector('.readingLead')?.focus({preventScroll:true});
}
async function requestAbstract(j,manual=false){
 const p=papers[j];
 if(!p||!opened.has(j)||!canLookUp(p)||abstractRequests.has(j)||(!manual&&(prefs.liveAbstracts===false||readingSessions.has(j))))return;
 const controller=new AbortController();
 abstractRequests.set(j,controller);
 readingSessions.set(j,{state:'loading'});renderLookup(j);
 const stop=setTimeout(()=>controller.abort(),19000);
 try{
  const item=await window.readPublicAbstract({doi:p.doi,pmid:p.pmid,title:p.title},controller.signal);
  if(abstractRequests.get(j)!==controller||!opened.has(j))return;
  const usable=item?.text?.trim()&&item.text.length<=40000&&safe(item.url);
  readingSessions.set(j,usable?{state:'ready',item}:{state:'empty'});
 }catch{
  if(abstractRequests.get(j)===controller&&opened.has(j))readingSessions.set(j,{state:'error'});
 }finally{
  clearTimeout(stop);
  if(abstractRequests.get(j)===controller){abstractRequests.delete(j);renderLookup(j);translateHere(j)}
 }
}
function sessionLead(p,j,sourceLinks,note,noteLink){
 const {state,item}=readingSessions.get(j)||{};
 const more=note?`<details class="editorBrief"><summary>中文导读</summary>${abstractParagraphs(note,true,'guideText')}<p class="credit">${links('导读来源 '+ico('up'),noteLink,'ext')}</p></details>`:'';
 if(state==='ready'){
  const local=onDeviceText(j);
  const authors=(item.authors?.length?item.authors:p.authors)||[];
  const authorLine=authors.length?authors.slice(0,3).join('，')+(authors.length>3?' 等':''):'';
  const notice=item.source==='PubMed'?links('NCBI 版权与免责声明','https://www.ncbi.nlm.nih.gov/home/about/policies/','ext'):'';
  return `<section class="readingLead liveLead" data-reading="live" tabindex="-1">
   <div class="cap"><strong>${local?'中文摘要（本机机译）':'作者原摘要'}</strong><span>${h(item.source)} · 即时读取</span>
   ${auto&&localAbstracts.get(j)?.zh?`<button class="plainBtn" data-action="bilingual">${local?'查看英文原摘要':'切回中文译文'}</button>`:''}</div>
   ${abstractParagraphs(local||item.text,!!local||chinese(item.text),'abText',true)}
   ${translationNote(p,j)}
   <p class="credit">${authorLine?h(authorLine)+' · ':''}${links(h(item.source)+' '+ico('up'),item.url,'ext')} ${notice}
    ${item.licenseUrl?links('许可说明',item.licenseUrl,'ext'):''}
    ${item.rights?`<span class="sourceRights">${h(item.rights)}</span>`:''}</p>${more}
  </section>`;
 }
 const pending=state==='loading';
 const label=pending?'正在读取作者摘要…':state==='error'?'摘要服务暂未响应':state==='empty'?'来源暂未提供可显示的摘要':'在线读取作者摘要';
 return `<section class="readingLead liveLead" data-reading="${pending?'loading':'missing'}" tabindex="-1" aria-busy="${pending}">
  <div class="cap"><strong role="status">${label}</strong>
  ${pending?'':`<button type="button" class="plainBtn" data-action="readAbstract">${state?'重新读取':'读取摘要'}</button>`}</div>
  ${pending?'':`<div class="credit">${sourceLinks} ${localPasteButton(p)}</div>`}${more}</section>`;
}
function readingLead(p,j,pm){
 const originalOnly=p.abstractOriginalOnly===true,zh=auto&&!original.has(j),ab=shownAbstract(p,j),translated=zh&&!!(p.abstractZh||onDeviceText(j));
 const abIsChinese=translated||chinese(ab);
 const machine=translated&&p.abstractMachine;
 const badge=onDeviceText(j)?'中文摘要（本机机译）':originalOnly?(abIsChinese?'中文原摘要 · 原样展示':!p.language||['en','eng'].includes(p.language)?'英文原摘要 · 原样展示':'作者原摘要 · 原样展示'):translated?(onDeviceText(j)?'中文摘要（本机机译）':machine?'中文摘要（未核机译）':'中文摘要（校译）'):chinese(ab)?'中文原摘要':!p.language||['en','eng'].includes(p.language)?'英文原摘要':'作者原摘要';
 const note=String(p.note||'').trim(),abstractLink=safe(p.abstractUrl),noteLink=safe(p.noteSourceUrl)||p.url;
 const originalUrl=safe(p.oaUrl)||p.url;
 const origin=abstractLink||safe(p.url)||safe(pm);
 const sourceLinks=abstractLink?links('到来源页读摘要 '+ico('up'),abstractLink,'ext'):links('查看论文原文 '+ico('up'),originalUrl,'ext')+(pm&&safe(pm)!==safe(originalUrl)?' '+links('PubMed '+ico('up'),pm,'ext'):'');
 if(ab)return `<section class="readingLead" data-reading="abstract">
 <div class="cap"><strong>${badge}</strong>
 ${auto&&(p.abstractZh||localAbstracts.get(j)?.zh)&&p.abstract?`<button class="plainBtn" data-action="bilingual">${translated?(!p.language||['en','eng'].includes(p.language)?'查看英文原摘要':'查看作者原摘要'):'切回中文译文'}</button>`:''}
 <button class="plainBtn" data-action="copyAbstract">复制摘要</button></div>
 ${abstractParagraphs(ab,abIsChinese,'abText',originalOnly)}${translationNote(p,j)}
 <p class="credit">${links(h(p.abstractRights||''),p.licenseUrl,'ext')} ${translated&&!/译文/.test(p.abstractRights||'')?'· 中文为本站参考翻译，非出版方官方版本。':''} ${p.reviewAbstract?'· 中文根据作者原摘要校译，不是出版方的官方译文。':p.abstractHold&&!translated?'· 历史译文存在疑点，本机尝试重译。':''} ${links('原始出处',origin,'ext')} ${originalOnly?`${links('出版社许可说明',p.abstractLicenseProof||p.licenseUrl,'ext')} <span class="leadHint">按来源许可保留作者原文；本机即时阅读的译文不会上传。</span>`:''}</p>
 ${note?`<details class="editorBrief"><summary>中文导读（非作者摘要）</summary>${abstractParagraphs(note,true,"guideText")}<p class="credit">${links('核对导读来源 '+ico('up'),noteLink,'ext')}</p></details>`:readingClues(p)}</section>`;
 const q=originalLookup(p),entry=onlineOriginals.get(p.id);
 if(q&&Array.isArray(entry))return onlineReadingBlock(entry,q,j);
 const yours=privateAbstracts.get(keyForPrivateAbstract(p));
 if(yours)return `<section class="readingLead privateLead" data-reading="private">
  <div class="cap"><strong>我保存的摘要 · 仅本机</strong><button type="button" class="plainBtn" data-action="pasteAbstract">编辑</button><button type="button" class="plainBtn" data-action="deletePrivateAbstract">删除</button></div>
  ${localSwitch(j)}${abstractParagraphs(onDeviceText(j)||yours.text,!!onDeviceText(j)||chinese(yours.text),'abText',true)}${translationNote(p,j)}
  <p class="credit">${links('我保存的来源 '+ico('up'),yours.source,'ext')} ${privateVolatile?'仅保留在本次页面，关闭或刷新会丢失。':'私人保存，不属本站索引，不会随备份导出。'}</p>
 </section>`;
 if(canLookUp(p))return sessionLead(p,j,sourceLinks,note,noteLink);
 if(note)return `<section class="readingLead" data-reading="guide">
 <div class="cap"><strong>中文导读</strong></div>
 ${abstractParagraphs(note,true)}
 <p class="credit">根据可核对的论文信息整理，非作者摘要。 ${links('核对导读来源 '+ico('up'),noteLink,'ext')} ${abstractLink?`<span class="leadHint">本站未转载摘要。 ${sourceLinks}</span>`:sourceLinks} ${localPasteButton(p)}${loadControl(p)}</p>
 </section>`;
 return `<section class="readingLead" data-reading="missing">
 <div class="cap"><strong>${abstractLink?'本站未转载摘要':'本站未收录摘要'}</strong></div>
 <p class="abText">${abstractLink?'可在来源页面直接阅读作者摘要。':'暂无可展示的摘要或导读，请到原文页面查阅。'}</p>
 <p class="credit">${sourceLinks} ${localPasteButton(p)}${loadControl(p)}</p>
 </section>`;
}
function detail(p,j){
 const zh=auto&&!original.has(j);
 const missing=prefs.unreviewedMT===true&&p.abstractOriginalOnly!==true&&!originalLookup(p)&&zh&&!p.titleHold&&!p.titleZh&&!chinese(p.title);
 const pm=safe(p.sources.find(x=>x.name==='PubMed')?.url)||(p.pmid?'https://pubmed.ncbi.nlm.nih.gov/'+encodeURIComponent(p.pmid)+'/':'');
 return readingLead(p,j,pm)+`<section class="paperUtilities">
 <div class="cap"><strong>${links("前往原文 "+ico("up"),p.url,"ext")} ${safe(p.oaUrl)?links("开放全文 "+ico("up"),p.oaUrl,"ext"):""}</strong><button type="button" class="plainBtn closeExcerpt" data-action="foldExcerpt">收起详情 ↑</button><button class="plainBtn read" data-action="read" aria-pressed="${read.has(p.id)}">${ico("read")} ${read.has(p.id)?"已读":"标为已读"}</button></div>
 ${p.scopeReason?`<p class="brief"><b>${p.scope==="观察"?"观察项":"入选依据"}</b>${h(p.scopeReason)}</p>`:""}
 <button class="plainBtn arrange" data-action="note">整理收藏${noteFor(p).folder?' · '+h(noteFor(p).folder):''}</button>
 <div class="tokens">${labelsFor(p).map(t=>`<button data-topic="${h(t)}" class="topic">${h(t)}</button>`).join("")}${p.topicOrigin==="核心期刊"?"<small>由核心期刊收录，未按刊名推断主题</small>":""}</div>
 ${missing?`<p class="credit">本机题名补译：${translationStatus()}</p><div class="detailsLinks">
 ${engineState==='downloadable'?'<button data-action="install">下载浏览器语言包并启用</button>':''}
 <button data-action="external">使用外部翻译 ${ico('up')}</button></div>`:''}
 </section>${reports(p)}
 <section><div class="cap"><strong>论文信息</strong><button class="plainBtn" data-action="copyTitle">复制原题</button></div>
 ${auto&&p.titleZh?`<p lang="en" class="abTitle">${h(p.title)}${p.titleChecked?'<small class="credit">中文题名据英文原题校订，非出版方官方译名。</small>':p.titleMachine?'<small class="credit">机器译题仅供快速浏览，原题与标识符保留。</small>':''}</p>`:''}
 <dl class="record">
  <dt>作者</dt><dd>${h(p.authors.join('; ')||'作者资料待补充')}</dd>
  <dt>期刊</dt><dd>${h(p.journal)}${p.type?' · '+h(p.type):''}</dd>
  ${jif(p,true)}
  <dt>日期</dt><dd>${paperDates(p,true)}</dd>
  ${p.doi?`<dt>DOI</dt><dd>${links(h(p.doi),p.url,'ext code')} <button class="note" data-action="copyDoi">复制 DOI</button></dd>`:''}
  ${p.pmid?`<dt>PMID</dt><dd>${links(h(p.pmid),pm,'ext code')}</dd>`:''}
  <dt>收录</dt><dd class="detailsLinks">${distinct(p.sources).map(s=>links(h(s.name)+ico('up'),s.url)).join('')||'暂无可用索引链接'}</dd>
 </dl></section>`;
}
function external(p){
 if(prefs.unreviewedMT!==true||p.abstractOriginalOnly===true||originalLookup(p))return;
 const message=p.titleZh||p.titleHold?'':p.title;
 if(!message.trim())return;
 const url='https://translate.google.com/?sl=auto&tl=zh-CN&op=translate&text='+encodeURIComponent(message.trim());
 openPanel('使用 Google 翻译',`<p>点击“继续”将打开第三方网站，向 Google 发送本篇缺少中文译文的公开题名，不发送摘要。不会提交你的收藏或检索历史。</p>
 <textarea id="manual" aria-label="将发送的论文文字" rows="6" readonly>${h(message.trim())}</textarea>
 <div class="btns"><button class="boxbtn" data-action="close">取消</button>${links('继续 ↗',url,'boxbtn primary')}</div>`);
}
// No browser translation download is ever requested without a specific user gesture.
let engine=null,engineState='unsupported',busy=false;
const translatorConfig={sourceLanguage:'en',targetLanguage:'zh'};
const tried=new Set();
function translationStatus(){
 return ({available:'可自动在本机补译。',downloading:'正在准备浏览器语言包…',downloadable:'需要手动下载浏览器语言包。',failed:'本机翻译暂不可用。',unsupported:'当前环境没有就绪的设备端翻译。'})[engineState]||'尚未就绪。';
}
function replacement(j){
 const item=main.querySelector(`[data-i="${j}"]`);
 if(!item)return;
 const p=papers[j],head=item.querySelector('h3');
 if(p.titleZh&&auto){
  head.removeAttribute('lang');head.innerHTML=titleButton(p,j)+titleAside(p);
  item.querySelector('.heldReason')?.remove();
  if(bilingual()&&p.titleZh&&!item.querySelector('.originalLine'))head.insertAdjacentHTML('afterend',`<p class="originalLine" lang="en" translate="no">${h(p.title)}</p>`);
 }else if(auto&&p.titleZhIssue){
  head.innerHTML=titleButton(p,j)+titleAside(p);
  head.title='当前显示原题';
 }
 if(opened.has(j)&&$('#ab'+j))$('#ab'+j).innerHTML=detail(p,j);
}
let preparingTranslator=null;
function checkTranslator(install=false,forAbstract=false){
 if((!forAbstract&&prefs.unreviewedMT!==true)||!window.Translator||!auto||engine)return;
 if(!preparingTranslator)preparingTranslator=prepareTranslator(install).finally(()=>{preparingTranslator=null});
 return preparingTranslator;
}
async function prepareTranslator(install){
 try{
  const state=install?'downloadable':await Translator.availability(translatorConfig);
  if(!auto)return;
  if(state==='available'||install){
   engineState='downloading';
   if(install){closePanel();tell('正在准备浏览器语言包…')}
   engine=await Translator.create(translatorConfig);
   engineState='available';
   if(install)tell('本机翻译可用');
  }else if(state==='downloadable')engineState=state;
 }catch{engineState='failed';if(install)tell('本机翻译暂不可用，保留原文')}
 if($('#localState'))$('#localState').textContent=translationStatus();
 if(auto){for(const j of opened)replacement(j);scheduleTranslations()}
}
// Retry only once with exact term spans protected. Reject dropped or repeated spans.
async function localDraft(src,validate){
 const result=await engine.translate(src);
 const issue=validate(src,result);
 if(!issue||!domainIssue(src,result))return {result,issue};
 const hits=termHits(src);
 if(!hits.length||hits.length>12||/⟦|⟧/.test(src))return {result,issue};
 const text=flat(src);
 let cursor=0,payload='';
 for(const [i,hit] of hits.entries()){
  payload+=text.slice(cursor,hit.index)+'⟦'+String.fromCharCode(65+i)+'⟧';
  cursor=hit.index+hit.word.length;
 }
 let second=await engine.translate(payload+text.slice(cursor));
 for(const [i,hit] of hits.entries()){
  const token='⟦'+String.fromCharCode(65+i)+'⟧';
  if(second.split(token).length!==2)return {result,issue};
  second=second.replace(token,hit.choices[0]);
 }
 if(/⟦|⟧/.test(second))return {result,issue};
 return {result:second,issue:validate(src,second)};
}

function checkBrowserTitle(src,zh){
 if(!zh||!/\p{Script=Han}/u.test(zh))return '未生成中文';
 const tidy=s=>s.normalize('NFKC').replace(/[‐‑–−]/g,'-');
 const a=tidy(src),b=tidy(zh);
 const badTerm=domainIssue(a,b);
 if(badTerm)return badTerm;
 if(/(?<![A-Za-z])(?:An|The|using|based|with|from|and|versus|formulations?|delivery|release|studies|drug|novel|vitro|vivo)(?![A-Za-z])/.test(b))return '英文残片';
 const numericIssue=window.validateReadingQuantities?.(src,zh);
 if(numericIssue)return numericIssue;
 const nums=s=>(s.match(/\d+(?:\.\d+)?|%/g)||[]).sort().join('|');
 if(nums(a)!==nums(b))return '数字或比例不符';
 const codes=a.match(/(?:[a-z]*[A-Z]{2,}[A-Za-z0-9]*|[a-zA-Z]+\d+[A-Za-z0-9]*|pH|[α-ωΑ-Ω])(?:-[A-Z\d]+)*\+?/g)||[];
 if(codes.some(x=>!b.includes(x)))return '缩写或化学式不符';
 for(const m of a.matchAll(/\b\d+(?:\.\d+)?\s*(?:mg|μg|ng|kg|mL|nm|μm|mol|mM|kDa|Gy|°C)(?:\/(?:kg|mL|L|h))?\b/g))
  if(!b.replace(/\s/g,'').includes(m[0].replace(/\s/g,'')))return '单位不符';
 if(/\b(without|not|fails? to)\b/i.test(a)&&!/[不无未非]|缺乏|避免|无需|失败|而非/.test(b))return '否定含义存疑';
 if(/新安非他明|万科霉素|纳诺齐梅|药物交付|经皮管理|�|(.{4,20})\1\1/.test(b))return '专业术语或表述存疑';
 for(const [en,cn] of [['neoantigen','新抗原'],['vancomycin','万古霉素'],['microneedle','微针'],['liposom','脂质体'],['hydrogel','凝胶'],['nanozyme','纳米酶']])
  if(a.toLowerCase().includes(en)&&!b.includes(cn))return '关键术语不符';
 return '';
}
let queuedTitles=false;
async function scheduleTranslations(){
 if(prefs.unreviewedMT!==true||!auto||!engine)return;
 if(busy){queuedTitles=true;return}
 queuedTitles=false;busy=true;
 const snapshot=rows,currentPage=page,range=pageRange(currentPage);
 try{
  for(const p of snapshot.slice(range.start,range.end)){
   if(snapshot!==rows||currentPage!==page||!auto||prefs.unreviewedMT!==true)break;
   const id=p.id+'title';
   if(p.abstractOriginalOnly===true||p.titleHold||!p.title||p.titleZh||tried.has(id)||!['','en','eng'].includes(p.language||''))continue;
   tried.add(id);
   try{
    const {result,issue}=await localDraft(p.title,checkBrowserTitle);
    if(result&&auto&&prefs.unreviewedMT===true){
     if(issue){p.titleZhIssue=issue;replacement(paperIndex.get(p));continue}
     delete p.titleZhIssue;
     p.unreadTitle=result;p.deviceTitle=true;applyReadingState(p);searchCache.delete(p);
     replacement(paperIndex.get(p));
    }
   }catch{/* the explicit original-language badge remains */}
  }
 }finally{
  busy=false;
  if(queuedTitles)queueMicrotask(scheduleTranslations);
 }
}

// Dates supplied by the index are civil days, not timestamps. Offset-free UTC
// arithmetic keeps the same Monday–Sunday boundaries in every viewer's locale.
const shiftDate=(ds,days)=>new Date(Date.parse(ds+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const monday=ds=>ds?shiftDate(ds,-((new Date(ds+'T00:00:00Z').getUTCDay()+6)%7)):'';
// A review always starts with the same search, date axis and global filters as the timeline.
// Review-only filters stay inside the chosen period, even when they match nothing.
let weekly=false,monthly=false,yearly=false,week='',weeks=[],rangeAnchor='';
let periodRows=[],periodScope='',review='all',breakdown='journals',subset='',showAll=false;
const periodStart=ds=>!ds?'':yearly?ds.slice(0,4)+'-01-01':ds.length<(monthly?7:10)?'':monthly?monthOf(ds)+'-01':monday(ds);
function clearReview(){
 review='all';subset='';showAll=false;periodScope='';
}
function setGranularity(next,anchorDay=''){
 const chosen=f.date||anchorDay||rangeAnchor||date(rows[0]||{})||'';
 clearReview();
 monthly=next==='monthly';yearly=next==='yearly';weekly=next!=='daily';
 rangeAnchor=chosen;
 week=weekly?periodStart(chosen):'';
 month=chosen.length>=7?monthOf(chosen):'';
 f.date='';
}
function inReview(p,choice){
 if(choice==='unread')return !read.has(p.id);
 if(choice==='review')return D.kind(p)==='综述';
 if(choice==='saved')return saved.has(p.id);
 return true;
}
function inSubset(p){
 if(!subset)return true;
 if(!monthly)return date(p)===subset;
 return breakdown==='journals'?journalBook.label(p.journal)===subset:labelsFor(p).includes(subset);
}
function weekRows(){
 weeks=groups(matching.map(p=>periodStart(date(p)))).sort().reverse();
 if(!weeks.includes(week))week=weeks[0]||'';
 const scope=JSON.stringify([view,week,mode,f,yearly,monthly]);
 if(periodScope!==scope){clearReview();periodScope=scope}
 periodRows=week?matching.filter(p=>periodStart(date(p))===week):[];
 const selected=periodRows.filter(p=>inReview(p,review)&&inSubset(p));
 if(selected.length&&!selected.some(p=>date(p)===rangeAnchor))rangeAnchor=date(selected[0]);
 if(selected.length&&rangeAnchor.length>=7)month=monthOf(rangeAnchor);
 return selected;
}
function reviewStrip(){
 const selected=periodRows.filter(inSubset);
 const options=[['all','全部'],['unread','未读'],['review','综述'],['saved','收藏']].filter(([id])=>!(view==='saved'&&id==='saved')&&!(f.unread&&id==='unread'));
 return `<div class="reviewStrip" role="group" aria-label="本期快速筛选">${options.map(([id,name])=>{
  const count=selected.filter(p=>inReview(p,id)).length;
  return `<button data-review="${id}" aria-pressed="${review===id}" ${!count&&id!==review?'disabled':''}>${name} <b>${count}</b></button>`;
 }).join('')}${online?'<small>仅统计已加载的检索结果</small>':''}</div>`;
}
function reviewCalendar(list){
 const dates=Array.from({length:yearly?12:7},(_,i)=>yearly?week.slice(0,4)+'-'+pad(i+1):shiftDate(week,i));
 const values=new Map();
 for(const p of list){
  const key=yearly?monthOf(date(p)):date(p);
  values.set(key,(values.get(key)||0)+1);
 }
 const max=Math.max(1,...values.values());
 const cells=dates.map((ds,i)=>{
  const count=values.get(ds)||0;
  const label=yearly?(i+1)+'月':'周'+'一二三四五六日'[i]+' '+Number(ds.slice(-2));
  const desc=ds+(count?' · '+count+' 篇，'+(yearly?'进入月回顾':'筛选当天'):' · 当前范围暂无记录');
  return `<button ${yearly?'data-review-month':'data-review-day'}="${ds}" title="${desc}" aria-label="${desc}" ${yearly?'':'aria-pressed="'+(ds===subset)+'"'} ${!count?'data-blank="true"':''} ${ds>today.slice(0,ds.length)?'disabled':''}><span>${label}</span><b>${count||'—'}</b><i style="--share:${Math.round(100*count/max)}%" aria-hidden="true"></i></button>`;
 }).join('');
 const incomplete=yearly?values.get(week.slice(0,4))||0:0;
 return `<div class="reviewCalendar ${yearly?'byYear':'byWeek'}">${cells}</div>
 <p class="reviewHint">${yearly?'点月份看月回顾，空白月可打开日历补查。仅计当前结果，不能据此判断全年发文量。':'点日期只看当天，再点返回全周。'}${incomplete?'另有 '+incomplete+' 篇仅标注年份。':''}</p>`;
}
function journalAndTopicReview(list){
 const counts=new Map();
 const isJournal=breakdown==='journals';
 for(const p of list){
  const keys=isJournal?[journalBook.label(p.journal)]:labelsFor(p).filter(t=>t!==noTag&&t!=='综述'&&t!=='研究论文');
  for(const key of keys)if(key)counts.set(key,(counts.get(key)||0)+1);
 }
 const sorted=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));
 const box=showAll?sorted:sorted.slice(0,4);
 const btn=([name,n])=>`<button ${isJournal?'data-review-journal':'data-review-topic'}="${h(name)}" aria-pressed="${name===subset}" title="${h(name)}"><span>${h(name)}</span><b>${n}</b></button>`;
 return `<div class="breakdownTabs"><button data-breakdown="journals" aria-pressed="${isJournal}">按期刊</button><button data-breakdown="topics" aria-pressed="${!isJournal}">按方向</button>
 ${sorted.length>4?`<button data-action="expandRanks" aria-expanded="${showAll}">${showAll?'收起':'查看全部 '+sorted.length}</button>`:''}</div>
 ${box.length?`<div class="breakdownItems">${box.map(btn).join('')}</div>`:'<p class="reviewHint">该范围暂缺可用的分类信息。</p>'}
 ${!isJournal?'<p class="reviewHint">一篇论文可以涉及多个方向，各项数量不可相加。</p>':''}`;
}
function handleReview(d){
 if(!weekly)return;
 if(d.blank){
  if(d.reviewMonth){month=d.reviewMonth;calendarAxis=mode;openPanel('日期导航','');body.append($('#calendar'));calendar();return}
  calendarAxis=mode;chooseDate(d.reviewDay);return;
 }
 let key;
 if(d.review){review=d.review===review?'all':d.review;key='review'}
 else if(d.breakdown){breakdown=d.breakdown;showAll=false;subset='';key='breakdown'}
 else if(d.reviewMonth){
  const keep=review;setGranularity('monthly',d.reviewMonth+'-01');refresh();
  review=keep;refresh();scrollTopOf($('#week'));return;
 }else{
  key=d.reviewDay?'reviewDay':d.reviewJournal?'reviewJournal':'reviewTopic';
  subset=subset===d[key]?'':d[key];
  if(d.reviewDay&&subset)rangeAnchor=subset;
 }
 refresh();
 const focus=$$('#week button').find(b=>b.dataset[key]===d[key]);
 focus?.focus({preventScroll:true});
}
// Count distinct articles per label. Journal-only discovery is not topic evidence.
const noTag='未命中主题词';
function labelsFor(p){
 const labels=D.labels(p);return labels.length?labels:[noTag];
}
const phraseStop=new Set('a an the by as at from in with to and or for of on its within that are can via using based into through toward towards than against between after during among is as by without their which this these new novel study role effects effect review recent insights impact approach potential applications perspective synthesis evaluation development advances design analysis'.split(' '));
const phraseCache=new WeakMap();
function titlePhrases(p){
 if(!phraseCache.has(p)){
  const pairs=new Set();
  for(const part of norm(p.title).split(/[,.;:()/?!"–—]/)){
   const words=part.match(/[a-zα-ω][a-zα-ω0-9-]*/gu)||[];
   for(let i=1;i<words.length;i++){
    const a=words[i-1],b=words[i];
    if(a.length>=2&&b.length>=2&&!phraseStop.has(a)&&!phraseStop.has(b))pairs.add(a+' '+b);
   }
  }
  phraseCache.set(p,pairs);
 }
 return phraseCache.get(p);
}
function periodInsights(list){
 const counts=new Map(),phrases=new Map();
 let overlap=0,none=0,links=0;
 const add=(m,k)=>m.set(k,(m.get(k)||0)+1);
 for(const p of list){
  const labels=labelsFor(p);
  if(labels[0]===noTag)none++;
  else{
   if(labels.length>1)overlap++;
   labels.forEach(t=>add(counts,t));
  }
  if(relatedNews(p).length||reportCount(p))links++;
  titlePhrases(p).forEach(t=>add(phrases,t));
 }
 const order=(a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN');
 const phraseList=[...phrases].filter(x=>x[1]>=2).sort(order).slice(0,12);
 const topics=[...counts].sort(order);
 if(none)topics.push([noTag,none]);
 const current=$('#week details[open]')?.dataset.period===week;
 const button=([name,n],key)=>`<button type="button" data-${key}="${h(name)}" aria-pressed="${key==='topic'?f.topics.includes(name):f.phrase===name}"><span>${h(name)}</span><b>${n}</b></button>`;
 return `<div class="periodCounts"><strong class="srOnly">${list.length} 篇论文</strong><span>${counts.size} 个标签</span>${links?`<button data-action="newsInPeriod">${links} 篇有相关报道</button>`:''}${online?'<span>仅统计已加载结果</span>':''}</div>
 <details class="periodInsights" data-period="${week}" ${current?'open':''}><summary>查看标签与题名词组</summary>
 <p>${list.length-none} 篇有标签，其中 ${overlap} 篇涉及多个方向。${none} 篇未命中主题词。每个标签下的论文各计一次，不按期刊推定研究方向。</p>
 <div class="periodGrid">${topics.map(t=>button(t,'topic')).join('')}</div>
 ${phraseList.length?`<h3>题名中常见的英文词组</h3><p>按包含该词组的论文数排列，列出最多 12 个重复出现的词组。点击即可筛选。</p>
 <div class="periodGrid phrases">${phraseList.map(t=>button(t,'phrase')).join('')}</div>`:''}
 </details>`;
}
function weekSummary(){
 pressed('#daily',!weekly);pressed('#weekly',weekly&&!monthly&&!yearly);pressed('#monthly',monthly);pressed('#yearly',yearly);
 $('#week').hidden=!weekly||!week||!periodRows.length;
 if($('#week').hidden)return;
 const idx=weeks.indexOf(week),last=shiftDate(week,6),unit=yearly?'年':monthly?'月':'周';
 const periodLabel=yearly?week.slice(0,4)+' 年':monthly?week.slice(0,4)+' 年 '+Number(week.slice(5,7))+' 月':week.replace(/-/g,'.')+' – '+last.slice(last.slice(0,4)===week.slice(0,4)?5:0).replace(/-/g,'.');
 const pool=periodRows.filter(p=>inReview(p,review));
 $('#week').innerHTML=`<div class="monthBar"><h2>${h(periodLabel)}</h2>
 ${yearly?'<button class="toLatest" data-action="findYear">查其他年份</button>':''}
 ${idx>0?`<button class="toLatest" data-action="latestPeriod">最近一${unit}</button>`:''}
 <button aria-label="前一有记录${unit}" data-action="earlier" ${weeks[idx+1]?'':'disabled'}>${ico('prev')}</button>
 <button aria-label="后一有记录${unit}" data-action="later" ${weeks[idx-1]?'':'disabled'}>${ico('next')}</button></div>
 ${reviewStrip()}${monthly?journalAndTopicReview(pool):reviewCalendar(pool)}
 ${subset?`<button class="reviewSelection" data-action="clearReview">${h(subset)}　${rows.length} 篇 ${ico('x')}</button>`:''}
 ${periodInsights(rows)}`;
}
const toggle=(set,key)=>set.has(key)?set.delete(key):set.add(key);
const viewportTop=()=>$('.toolbar').getBoundingClientRect().bottom;
function visibleRows(){
 const top=viewportTop();
 return $$('.paper').map(el=>({el,id:el.dataset.i,rect:el.getBoundingClientRect()}))
  .filter(x=>!x.el.closest('.dayBody[inert]')&&x.rect.bottom>=top+22&&x.rect.top<=innerHeight);
}
function activeDate(){
 const visible=visibleRows(),top=viewportTop();
 // If only the end of the previous paper is visible, anchor the first complete card.
 const first=visible.find(x=>x.rect.top>=top-2&&x.rect.top<=top+Math.min(145,innerHeight*.22))||visible[0];
 return first?date(papers[Number(first.id)]):'';
}
function captureViewport(preserve){
 const states=visibleRows();
 const focus=document.activeElement?.closest?.('.paper');
 const active=document.activeElement,summaryTopic=active?.closest('#week')?active.dataset.topic:null;
 return {states,focus,active,summaryTopic,preserve:preserve&&scrollY>35};
}
function animateViewport(initial,direction=0,slide=false){
 const find=id=>main.querySelector('[data-i="'+id+'"]');
 const before=new Map(initial.states.map(x=>[x.id,x.rect.top]));
 const anchor=initial.preserve&&initial.states.find(x=>find(x.id));
 if(anchor){
  const displacement=find(anchor.id).getBoundingClientRect().top-anchor.rect.top;
  if(Math.abs(displacement)>1)window.scrollBy(0,displacement);
 }
 if(initial.focus&&!document.contains(initial.focus)){
  const next=find(initial.focus.dataset.i),action=initial.active?.dataset?.action;
  if(next){
   const control=action&&[...next.querySelectorAll('button')].find(b=>b.dataset.action===action);
   (control||next).focus({preventScroll:true});
  }
 }
 if(!document.contains(initial.active)&&initial.summaryTopic){
  const restore=$$('#week [data-topic]').find(b=>b.dataset.topic===initial.summaryTopic)||$('#monthly[aria-pressed=true],#weekly[aria-pressed=true]');
  restore?.focus({preventScroll:true});
 }
 if(reduced()||!main.animate)return !!anchor;
 if(slide){ 
  const step=direction<0?-7:7;
  for(const el of [$('#week'),main])if(!el.hidden){
   el.animate([{opacity:.76,transform:'translateX('+step+'px)'},{opacity:1,transform:'none'}],{duration:230,easing:'cubic-bezier(.22,.72,.22,1)'});
  }
  return !!anchor;
 }
 if(document.activeElement===search)return !!anchor;
 for(const {el,id,rect} of visibleRows().slice(0,7)){
  if(!before.has(id)){
   el.animate([{opacity:.73,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:165,easing:'ease-out'});
  }else{
   const dx=Math.max(-19,Math.min(19,before.get(id)-rect.top));
   if(Math.abs(dx)>3)el.animate([{transform:'translateY('+dx+'px)'},{transform:'none'}],{duration:185,easing:'cubic-bezier(.2,.72,.2,1)'});
  }
 }
 return !!anchor;
}
function expand(j){
 const el=$('#ab'+j);
 const style=getComputedStyle(el);
 const prior=el.hidden?null:{maxHeight:el.offsetHeight+'px',opacity:Number(style.opacity),marginTop:style.marginTop,paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,overflow:'hidden'};
 el.getAnimations?.().forEach(a=>a.cancel());
 toggle(opened,j);
 const closing=!opened.has(j);
 if(closing)endLookup(j);
 if(closing&&(f.unread||weekly&&review==='unread')&&read.has(papers[j].id)){refresh(true,true);return}
 if(!closing&&el.hidden){
  const p=papers[j];if(!p.remote||saved.has(p.id)){prefs.lastPaper=p.id;lastPaper=p}
  if(prefs.autoRead!==false){read.add(p.id);el.closest('article').toggleAttribute('data-read',true)}
  persist();if(weekly)weekSummary();el.hidden=false;el.innerHTML=detail(p,j);
 }
 const settle=()=>{if(!opened.has(j)){el.hidden=true;el.innerHTML=''}};
 if(!reduced()&&el.animate){
  const next=getComputedStyle(el);
  const full={maxHeight:el.scrollHeight+'px',marginTop:next.marginTop,paddingTop:next.paddingTop,paddingBottom:next.paddingBottom,opacity:1,overflow:'hidden'};
  const zero={maxHeight:'0px',marginTop:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,overflow:'hidden'};
  const motion=el.animate([prior||zero,closing?zero:full],{duration:closing?165:245,easing:'cubic-bezier(.25,.7,.25,1)'});
  motion.onfinish=settle;
 }else settle();
 el.toggleAttribute('inert',closing);
 el.closest('article').querySelectorAll('[data-action=expand]').forEach(b=>b.setAttribute('aria-expanded',!closing));
 if(!closing){
  if(originalLookup(papers[j])&&prefs.liveAbstracts!==false&&!privateAbstracts.has(keyForPrivateAbstract(papers[j])))loadOriginal(j);
  else requestAbstract(j);
  translateHere(j);scheduleTranslations();
  requestAnimationFrame(()=>{
   if(!opened.has(j)||!el.isConnected)return;
   const lead=el.querySelector('.readingLead .abText')||el.querySelector('.readingLead'),article=el.closest('article');
   if(!lead||!article)return;
   const y=lead.getBoundingClientRect().top,need=y+95-innerHeight;
   if(need>0){
    const trigger=article.querySelector('.titleOpen')||article;
    const canKeep=Math.max(0,trigger.getBoundingClientRect().top-viewportTop()-6);
    window.scrollBy({top:Math.min(need+8,canKeep>0?canKeep:need+8),behavior:reduced()?'instant':'smooth'});
   }
  });
 }
}
function mark(j,save=false){
 const group=save?saved:read,p=papers[j];
 toggle(group,p.id);persist();if(save&&p.remote)saveFinds();
 if(weekly)weekSummary();
 const active=group.has(p.id),el=main.querySelector(`[data-i="${j}"]`);
 if((save&&(view==='saved'||weekly&&review==='saved')&&!active)||(!save&&(f.unread||weekly&&review==='unread')&&active)){
  refresh(false,true);
 }else if(el){
  const btn=el.querySelector(save?'.bookmark':'.read');
  if(btn){btn.setAttribute('aria-pressed',active);if(!save)btn.innerHTML=ico("read")+(active?" 已读":" 标为已读")}
  if(!save){el.toggleAttribute('data-read',active);if(btn)btn.title=(active?'标为未读':'标为已读')+' (R)'}
  $('#savedCount').textContent=saved.size||'';
 }
 tell(save?(active?'已加入收藏':'已取消收藏'):(active?'已标为已读':'已标为未读'),()=>{
  toggle(group,p.id);persist();if(save&&p.remote)saveFinds();refresh(false,true);
 });
}
function dayRead(ds,trigger){
 const refocus=trigger===document.activeElement;
 const ids=rows.filter(p=>date(p)===ds&&!read.has(p.id)).map(p=>p.id);
 if(!ids.length){tell('当日筛选结果已全部读过');return}
 ids.forEach(x=>read.add(x));persist();refresh(false,true);
 if(refocus){const next=$$('[data-batch]').find(b=>b.dataset.batch===ds)||$('#filters');next.focus({preventScroll:true})}
 tell('已将当日筛选结果中的 '+ids.length+' 篇标为已读',()=>{
  ids.forEach(x=>read.delete(x));persist();refresh(false,true)
 });
}
function reset(){
 endSearch();f=clean();if(view==='all'&&prefs.mine){prefs.mine=false;persist()}$('#search').value='';month='';week='';rangeAnchor='';closePanel();refresh(true);
}
function translateSwitch(){
 const anchor=$$('.paper').find(el=>el.getBoundingClientRect().bottom>$('.toolbar').getBoundingClientRect().bottom);
 const top=anchor?.getBoundingClientRect().top;
 const index=anchor?.dataset.i;
 auto=!auto;original.clear();persist();
 refresh(false,true);
 const next=main.querySelector(`[data-i="${index}"]`);
 if(next)window.scrollBy(0,next.getBoundingClientRect().top-top);
 if(auto&&prefs.unreviewedMT===true)checkTranslator();
 if(auto)for(const j of opened)translateHere(j);
 if(!modal.open)tell(auto?'已开启中文优先':'已切换为原文');
}
function toggleUnreviewed(){
 prefs.unreviewedMT=prefs.unreviewedMT!==true;
 papers.forEach(applyReadingState);searchCache=new WeakMap();
 if(prefs.unreviewedMT===true)tried.clear();
 persist();refresh(false,true);
 settings();$('#unreviewedMT')?.focus({preventScroll:true});
 if(prefs.unreviewedMT===true)checkTranslator();
}
function movePeriod(delta,button){
 const destination=weeks[weeks.indexOf(week)+delta];
 if(!destination)return;
 const keyboard=button===document.activeElement||button?.matches(':focus-visible');
 week=destination;
 month=monthOf(week);
 refresh(true,false,delta>0?'older':'newer');
 if(keyboard){
  const side=delta>0?'earlier':'later',other=delta>0?'later':'earlier';
  const focus=document.querySelector('#week [data-action="'+side+'"]:not(:disabled)')||document.querySelector('#week [data-action="'+other+'"]:not(:disabled)');
  focus?.focus({preventScroll:true});
 }
}
function moveCalendar(delta){
 const [year,num]=month.split('-').map(Number);
 const dest=new Date(Date.UTC(year,num-1-delta,1)).toISOString().slice(0,7);
 if(dest<'1500-01'||dest>monthOf(today))return;
 month=dest;
 calendar();
 const side=delta>0?'prev':'next',other=delta>0?'next':'prev';
 const focus=document.querySelector('#calendar [data-action="'+side+'"]:not(:disabled)')||document.querySelector('#calendar [data-action="'+other+'"]:not(:disabled)');
 focus?.focus({preventScroll:true});
}
// Build a public citation, not a copy of the DOM, viewer URL or private reading state.
function citationURL(p){
 const doiURL=value=>{
  let doi;
  try{doi=decodeURIComponent(String(value||'').trim().replace(/^(?:https:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,''))}catch{return ''}
  if(!/^10\.\d{4,9}\/[^\s"'<>\\?#%\x00-\x1f\u007f-\u009f\u202a-\u202e\u2066-\u2069]{1,240}$/i.test(doi)
      ||doi.split('/').some(part=>!part||part==='.'||part==='..'))return '';
  try{return 'https://doi.org/'+encodeURI(doi)}catch{return ''}
 };
 const doi=doiURL(p.doi);
 if(doi)return doi;
 if(/^[1-9]\d{0,8}$/.test(String(p.pmid||'')))return 'https://pubmed.ncbi.nlm.nih.gov/'+p.pmid+'/';
 // Only known, canonical article routes may stand in for missing IDs. No query or fragments.
 const u=safe(p.url).split(/[?#]/)[0];
 if(/^https:\/\/(?:dx\.)?doi\.org\//i.test(u))return doiURL(u);
 if(/^https:\/\/(?:pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d{0,8}|pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC[1-9]\d{0,9}|www\.nature\.com\/articles\/[a-z\d.-]+)\/?$/i.test(u))return u;
 return '';
}
function citationDate(p){
 const d=String(p.date||'');
 if(!/^[1-9]\d{3}(?:-\d{2}(?:-\d{2})?)?$/.test(d))return '';
 const [y,m=1,day=1]=d.split('-').map(Number);
 if(m<1||m>12||day<1||day>new Date(Date.UTC(y,m,0)).getUTCDate())return '';
 const label=['在线发表','刊期','出版日期'].includes(p.dateType)?p.dateType:'发表';
 return label+' '+d;
}
function sharePaper(j,trigger){
 const p=papers[j];
 if(!p)return;
 const clean=x=>typeof x==='string'?x.replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim():'';
 const authors=Array.isArray(p.authors)?p.authors.map(clean).filter(Boolean):[];
 const byline=authors.length>2?authors[0]+' 等':authors.join('、');
 const originalTitle=clean(p.title),heading=(auto&&p.titleChecked?clean(p.reviewTitle):'')||originalTitle;
 const sub=heading!==originalTitle?originalTitle:'';
 const journal=clean(p.journal);
 const meta=[journal,byline].filter(Boolean).join(' · ');
 const when=citationDate(p),url=citationURL(p);
 const text=[heading,sub,meta,when].filter(Boolean).join('\n');
 const payload={title:heading,text,url};
 let native=false;
 try{native=!!url&&typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(payload))}catch{}
 trigger.focus({preventScroll:true});
 openPanel('分享论文',[
  '<div class="sharePreview"><div class="shareHeader"><b>安布雷拉</b><span>'+h(when)+'</span></div>',
  '<h3>'+h(heading)+'</h3>',
  sub?'<p lang="en">'+h(sub)+'</p>':'',
  '<div class="shareMeta">'+h(meta)+'</div>',
  url?links('<span>'+h(url)+'</span>'+ico('up'),url,'shareLink','在新标签页阅读'):'<p>暂无可核实的公开链接，可复制题名和出处检索。</p>',
  '</div><div class="shareActions">',
  url?'<button type="button" class="boxbtn" id="shareURL">复制链接</button>':'',
  '<button type="button" class="boxbtn primary" id="shareCitation">'+(url?'复制卡片':'复制题录')+'</button>',
  native?'<button type="button" class="boxbtn" id="shareNative">'+ico('share')+'系统分享</button>':'',
  '</div><div class="shareFoot"><span role="status" aria-live="polite" id="shareStatus">'+(url?'卡片文字含原文链接，可直接粘贴发送。':'仅复制题录，不含链接。')+'</span>',
  url?'<button type="button" id="shareImage">'+ico('save')+'保存图片</button>':'',
  '</div><textarea id="shareManual" aria-label="手动复制" rows="4" readonly hidden></textarea>'
 ].join(''));
 const status=$('#shareStatus'),manual=$('#shareManual');
 const copyPublic=async(value,message)=>{
  manual.hidden=true;
  try{await navigator.clipboard.writeText(value);status.textContent=message}
  catch{
   if(!modal.open||!manual.isConnected)return;
   manual.value=value;manual.hidden=false;manual.focus();manual.select();
   status.textContent='未能自动复制。请按 Ctrl+C，或长按下方文字复制。';
  }
 };
 $('#shareCitation').onclick=()=>copyPublic(url?text+'\n'+url:text,url?'卡片文字和链接已复制。':'题录已复制。');
 if(!url)return;
 $('#shareURL').onclick=()=>copyPublic(url,'原文链接已复制。');
 if(native)$('#shareNative').onclick=async()=>{
  manual.hidden=true;
  try{await navigator.share(payload);status.textContent='已交给系统分享，请在所选应用确认发送。'}
  catch(e){status.textContent=e.name==='AbortError'?'已取消分享。':'未能打开系统分享，请复制卡片。'}
 };
 $('#shareImage').onclick=()=>{
  manual.hidden=true;
  try{
   saveCitationImage(heading,sub,meta,when,url);
   status.textContent='图片中的网址不可点击，建议同时发送链接。';
  }catch{status.textContent='此卡片无法保存图片，请复制卡片文字。'}
 };
}
// Local-only PNG. Never capture the page or send content to a QR/image service.
function saveCitationImage(heading,sub,meta,when,url){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
 if(!c||[heading,sub,meta,url].join('').length>3500)throw Error();
 const lines=[];
 let y=142;
 function paragraph(value,font,color,step){
  if(!value)return;
  c.font=font;
  let line='';
  function put(){lines.push({line,font,color,y});line='';y+=step}
  for(const word of value.match(/[a-z0-9]+|\s+|./giu)||[]){
   if(line&&c.measureText(line+word).width>932)put();
   for(const ch of word){
    if(line&&c.measureText(line+ch).width>932)put();
    if(line||ch!==' ')line+=ch;
   }
  }
  if(line)put();
  y+=22;
 }
 paragraph(heading,'bold 48px serif','#242725',70);
 paragraph(sub,'33px sans-serif','#505954',48);
 paragraph(meta,'bold 30px sans-serif','#326554',45);
 const rule=y;
 y+=40;
 paragraph(url,'30px monospace','#426477',44);
 if(y>3980)throw Error();
 canvas.width=1080;canvas.height=y+51;
 c.fillStyle='#fffefa';c.fillRect(0,0,1080,canvas.height);
 c.textBaseline='top';c.fillStyle='#b73624';c.fillRect(72,71,31,4);
 c.font='bold 31px serif';c.fillText('安布雷拉',123,53);
 c.fillStyle='#5d625e';c.font='27px sans-serif';c.textAlign='right';c.fillText(when,1008,55);
 c.textAlign='left';c.fillStyle='#dedfda';c.fillRect(72,rule,936,2);
 for(const row of lines){c.font=row.font;c.fillStyle=row.color;c.fillText(row.line,72,row.y)}
 const a=document.createElement('a');a.download='安布雷拉-'+url.split('/').filter(Boolean).pop().replace(/[^a-z0-9.-]/gi,'_').slice(0,58)+'.png';
 a.href=canvas.toDataURL('image/png');
 if(!a.href.startsWith('data:image/png'))throw Error();
 document.body.append(a);a.click();a.remove();
}
function showDay(axis,day){
 if(!day)return;
 closePanel();f=clean();search.value='';view='all';mode=axis;
 setGranularity('daily',day);f.date=day;f.archiveOnly=papers.some(p=>(p.quick||p.remote&&saved.has(p.id))&&p[axis]===day);
 foldedDays.delete(day);refresh(true);
}
const actions={
 findYear:()=>{
  const group=online?.lab;
  openPanel('按年份查文献',`<form id="findYear"><p>${group?'按发表年份在 PubMed 检索课题组「'+h(group.name)+'」。':'按发表年份检索 PubMed 和 Crossref，合并到年回顾。'+(f.journalLabel?'当前限定期刊为 '+h(f.journalLabel)+'。':'需要输入关键词、作者或 DOI。')}仅在提交后发送检索条件。</p>
  <label>发表年份<input id="reviewYear" type="number" min="1500" max="${today.slice(0,4)}" value="${Math.max(1500,Number(week.slice(0,4))-1)}" required></label>
  <label ${group?'hidden':''}>检索词<input id="reviewQuery" maxlength="320" autocomplete="off" placeholder="${f.journalLabel?'可留空查看本刊':'例如 lipid nanoparticle'}" value="${h(view==='saved'?'':f.search||f.keyword)}" ${f.journalLabel||group?'':'required'}></label>
  <div class="btns"><button type="button" class="boxbtn" data-action="close">取消</button><button class="boxbtn primary">联网检索</button></div></form>`);
  $('#findYear').onsubmit=e=>{
   e.preventDefault();
   if(!group&&!f.journalLabel&&!$('#reviewQuery').value.trim()){$('#reviewQuery').focus();return}
   search.value=group?'':$('#reviewQuery').value.trim();
   $('#yearFrom').value=$('#yearTo').value=$('#reviewYear').value;
   closePanel();startSearch();setGranularity('yearly');refresh();
  };
 },
 latestPeriod:()=>{week=weeks[0];clearReview();refresh(true)},
 expandRanks:()=>{showAll=!showAll;weekSummary();$('#week [data-action=expandRanks]')?.focus({preventScroll:true})},
 clearReview:()=>{subset='';review='all';refresh(true)},
 release:releaseNotes,follow:()=>editFollows(),followQuery:()=>editFollows(true),resume:resumeReading,
 note:editNote,bibtex,dismissStatus:()=>{lastCheck=null;manualNotice()},
 journal:j=>{const name=papers[j].journal;selectJournal(journalBook.names(name),journalBook.label(name))},
 readAbstract:j=>requestAbstract(j,true),retryAbstract:j=>{localAbstracts.delete(j);translateHere(j)},
 foldExcerpt:j=>{
  const top=$('#ab'+j)?.closest('article');
  if(opened.has(j))expand(j);
  if(top){
   top.querySelector('.titleOpen')?.focus({preventScroll:true});
   window.scrollBy({top:top.getBoundingClientRect().top-viewportTop()-14,behavior:'instant'});
  }
 },
 toggleLive:()=>{
  prefs.liveAbstracts=prefs.liveAbstracts===false;persist();
  $('#autoRead').setAttribute('aria-checked',String(prefs.liveAbstracts));
  if(!prefs.liveAbstracts)for(const j of [...readingSessions.keys()]){endLookup(j);renderLookup(j)}
 },
 exportNow:()=>ris(),
 checkIndex:()=>checkIndex(true),
 loadIndex:()=>{const url=new URL(location.href);url.searchParams.set('v',Date.now());location.replace(url)},
 scopeSearch:()=>{
  const field=$('#supplementQuery');
  if(!field.value.trim()){field.focus();return}
  f.journalLabel='';f.issn='';search.value=field.value.trim();$('#yearFrom').value='';$('#yearTo').value='';
  closePanel();startSearch();
 },
 allNews:()=>{closePanel();endSearch();view='all';mode='date';f=clean();f.newsOnly=true;search.value='';setGranularity('daily');refresh(true)},
 newsInPeriod:()=>{f.newsOnly=!f.newsOnly;refresh(true)},network:()=>startSearch(),netExit:()=>online?.lab?backFromLab():reset(),netRetry:()=>moreSearch(true),
 quick:()=>manualUpdate(),quickInfo,
 quickView:()=>{
  closePanel();view='all';mode='firstSeen';search.value='';f=clean();f.localOnly=true;
  setGranularity('daily');refresh(true);
 },
 share:sharePaper,
 close:closePanel,reset,top:()=>window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'}),
 latest:()=>showDay('firstSeen',lastIngestDay),
 scopeNew:()=>showDay('firstSeen',formatTime(feed.generatedAt).slice(0,10)),
 scopePub:()=>showDay('date',formatTime(feed.generatedAt).slice(0,10)),
 sources,undo:()=>{if(undo){undo();tell('已撤销')}},
 earlier:(_i,b)=>movePeriod(1,b),
 later:(_i,b)=>movePeriod(-1,b),
 calToday:()=>{month=monthOf(today);calendar()},
 jumpToDay:()=>{const el=$('#jumpDay');if(el.value&&el.reportValidity())chooseDate(el.value)},
 lookupDay:()=>manualUpdate(f.date),
 prev:()=>moveCalendar(1),next:()=>moveCalendar(-1),
 allDates:()=>{f.date='';week='';month='';weekly=false;monthly=false;yearly=false;clearReview();rangeAnchor='';closePanel();refresh(true)},
 backup:()=>saveFile('Umbrella-records-'+today+'.json',JSON.stringify({app:'umbrella-v1',saved:[...saved],read:[...read],library:prefs.library,follows:prefs.follows,followedJournals:prefs.followedJournals},null,2)),
 import:()=>$('#restore').click(),
 read:j=>mark(j),bookmark:j=>mark(j,true),expand,
 bilingual:j=>{toggle(original,j);$('#ab'+j).innerHTML=detail(papers[j],j);$('#ab'+j+' [data-action=bilingual]').focus({preventScroll:true})},
 copyTitle:j=>copy(papers[j].title),copyDoi:j=>copy(papers[j].doi),copyAbstract:j=>copy(shownAbstract(papers[j],j)),
 loadOriginal,pasteAbstract:editPrivateAbstract,deletePrivateAbstract,external:j=>external(papers[j]),install:()=>checkTranslator(true),unreviewed:toggleUnreviewed
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const d=b.dataset,j=Number(b.closest('article')?.dataset.i);
 if(d.review||d.reviewDay||d.reviewMonth||d.reviewTopic||d.reviewJournal||d.breakdown){handleReview(d);return}
 if(d.pageNumber){changePage(Number(d.pageNumber));return}
 if(d.action){actions[d.action]?.(j,b);return}
 if('lab' in d){openLab(labs[Number(d.lab)]);return}
 if(d.view){navigateTo(d.view);return}
 if(d.shelf){chooseShelf(d.shelf);return}
 if(d.basis){
  if(online&&d.basis==='firstSeen'){tell('联网论文没有本站收录时间，请先退出联网检索');return}
  if(mode!==d.basis){
   mode=d.basis;prefs.basis=mode;persist();
   f.date='';month='';week='';rangeAnchor='';refresh(true);
  }
  return;
 }
 if(d.mode){if(online&&d.mode==='firstSeen'){tell('请退出联网检索后查看收录时间');return}if(changeFilterBasis(d.mode))return;if(d.mode!==mode){mode=d.mode;prefs.basis=mode;persist();f.date='';month='';week='';rangeAnchor='';refresh(true)}return}
 if(d.phrase){f.phrase=f.phrase===d.phrase?'':d.phrase;refresh(true);return}
 if('topic' in d){f.topics=f.topics.includes(d.topic)?f.topics.filter(x=>x!==d.topic):[...f.topics,d.topic];refresh(true);return}
 if(d.clearList){if(d.clearList==='journals'){f.journalLabel='';f.issn=''}f[d.clearList]=f[d.clearList].filter((_,i)=>String(i)!==d.index);refresh(true);return}
 if(d.clear){if(d.clear==='journalLabel'){if(online)endSearch();f.journals=[];f.issn=''}f[d.clear]=clean()[d.clear];refresh(true);return}
 if(d.calendarAxis){calendarAxis=d.calendarAxis;calendar();$('#calendar [data-calendar-axis="'+calendarAxis+'"]').focus();return}
 if(d.date){chooseDate(d.date);return}
 if('day' in d){toggleDay(b);return}
 if('batch' in d){dayRead(d.batch,b);return}
 if(d.pref){
  prefs[d.pref]=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',prefs[d.pref]);theme();stopInterfaceMotion();persist();return;
 }
 switch(b.id){
  case 'health':case 'scope':sources();break;
  case 'settings':settings();break;
  case 'zh':translateSwitch();break;
  case 'filters':filters();break;
  case 'timeInfo':timeGuide();break;
  case 'daily':case 'weekly':case 'monthly':case 'yearly':{
   if(b.id===(yearly?'yearly':monthly?'monthly':weekly?'weekly':'daily')){if(weekly)$('#week').scrollIntoView({block:'start'});else if(f.date)actions.allDates();else actions.top();break}
   const movingToSelected=!!f.date;
   setGranularity(b.id,scrollY>150?activeDate():rangeAnchor||activeDate());
   refresh(true,false,movingToSelected?'range-target':'range');break;
  }
  
  case 'export':closePanel();ris();break;
  case 'calMobile':case 'dateJump':openCalendar();break;
 }
});
// Typing stays local. Only explicit submission contacts the literature databases.

const dictionary={
 "药物递送系统": "drug delivery system",
 "靶向药物递送": "targeted drug delivery",
 "药物递送": "drug delivery",
 "控释": "controlled release",
 "缓释": "sustained release",
 "调释": "modified release",
 "药物释放": "drug release",
 "长效注射剂": "long acting injectable",
 "口服递送": "oral delivery",
 "鼻腔递送": "intranasal delivery",
 "口服生物利用度": "oral bioavailability",
 "生物利用度": "bioavailability",
 "药代动力学": "pharmacokinetics",
 "药效学": "pharmacodynamics",
 "制剂": "formulation",
 "亲水性": "hydrophilic",
 "疏水性": "hydrophobic",
 "辅料": "excipient",
 "可注射水凝胶": "injectable hydrogel",
 "水凝胶微球": "hydrogel microsphere",
 "水凝胶": "hydrogel",
 "微针": "microneedle",
 "经皮": "transdermal",
 "脂质纳米颗粒": "lipid nanoparticle",
 "固体脂质纳米颗粒": "solid lipid nanoparticle",
 "纳米药物": "nanomedicine",
 "纳米载体": "nanocarrier",
 "纳米颗粒": "nanoparticle",
 "脂质体": "liposome",
 "纳米混悬剂": "nanosuspension",
 "纳米乳": "nanoemulsion",
 "外泌体": "exosome",
 "细胞外囊泡": "extracellular vesicle",
 "药物载体": "drug carrier",
 "抗体偶联药物": "antibody drug conjugate",
 "核酸": "nucleic acid",
 "前药": "prodrug",
 "疫苗": "vaccine",
 "闪烁体": "scintillator",
 "闪烁": "scintillation",
 "纳米闪烁体": "nanoscintillator",
 "X 射线诱导光动力治疗": "X ray induced photodynamic therapy",
 "X 射线成像": "X ray imaging",
 "X 射线": "X ray",
 "室温磷光": "room temperature phosphorescence",
 "有机磷光闪烁体": "organic phosphorescent scintillator",
 "磷光": "phosphorescence",
 "辐射发光": "radioluminescence",
 "光动力治疗": "photodynamic therapy",
 "活性氧": "reactive oxygen species",
 "单线态氧": "singlet oxygen",
 "磷脂": "phospholipid",
 "铁死亡": "ferroptosis",
 "铁死亡易感性": "ferroptotic susceptibility",
 "肝细胞癌": "hepatocellular carcinoma",
 "肺鳞状细胞癌": "lung squamous cell carcinoma",
 "贝伐珠单抗": "bevacizumab",
 "巨噬细胞": "macrophage",
 "过继性 T 细胞疗法": "adoptive T cell therapy",
 "肿瘤微环境": "tumor microenvironment",
 "实体瘤": "solid tumor",
 "骨关节炎": "osteoarthritis",
 "糖蛋白": "glycoprotein",
 "血脑屏障": "blood brain barrier",
 "量子点": "quantum dot",
 "代谢重编程": "metabolic rewiring",
 "胶质母细胞瘤": "glioblastoma",
 "声动力治疗": "sonodynamic therapy",
 "放射动力治疗": "radiodynamic therapy",
 "溶酶体": "lysosome",
 "线粒体功能障碍": "mitochondrial dysfunction",
 "临床试验": "clinical trial",
 "药物靶向": "drug targeting",
 "载药": "drug loading",
 "环糊精": "cyclodextrin",
 "水溶解度": "aqueous solubility",
 "糖尿病创面愈合": "diabetic wound healing",
 "可生物降解的": "biodegradable",
 "氧化还原稳态": "redox homeostasis",
 "诊疗一体化": "theranostic",
 "免疫治疗": "immunotherapy",
 "氢化可的松": "hydrocortisone",
 "铁死亡抵抗": "ferroptosis resistance",
 "减轻": "attenuate",
 "抑制": "inhibit",
 "界面设计": "interfacial design",
 "纳米晶体": "nanocrystal",
 "灵芝酸 A": "ganoderic acid A",
 "T 细胞": "T cell",
 "溶酶体氧化还原稳态": "lysosomal redox homeostasis",
 "免疫检查点抑制剂": "immune checkpoint inhibitor",
 "肿瘤治疗": "cancer therapy",
 "结直肠": "colorectal",
 "溃疡性结肠炎": "ulcerative colitis",
 "难治性": "refractory",
 "硒蛋白": "selenoprotein",
 "可电离脂质": "ionizable lipid",
 "载荷处置": "payload disposition",
 "纳米材料": "nanomaterial",
 "临床转化": "clinical translation",
 "治疗效果": "therapeutic efficacy",
 "mRNA 疫苗": "mRNA vaccine",
 "细胞内递送": "intracellular delivery",
 "靶向治疗": "targeted therapy",
 "口服给药": "oral administration",
 "壳聚糖": "chitosan",
 "线粒体复合物 I": "mitochondrial complex I",
 "基因沉默": "gene silencing",
 "可降解的": "degradable",
 "生物相容性": "biocompatibility",
 "闪烁纳米粒": "scintillating nanoparticle",
 "长效": "long acting",
 "用药依从性": "medication adherence",
 "皮脂腺细胞": "sebocyte",
 "靶向皮脂腺细胞的": "sebocyte targeted",
 "皮脂": "sebum",
 "皮脂分泌": "sebum production",
 "细菌感染": "bacterial infection",
 "瘢痕形成": "scar formation",
 "瘢痕": "scar",
 "痤疮": "acne",
 "寻常痤疮": "acne vulgaris",
 "炎症性皮肤病": "inflammatory dermatosis",
 "皮脂代谢失调": "sebaceous lipid dysregulation",
 "炎症细胞激活": "inflammatory cell activation",
 "微生物失衡": "microbial imbalance",
 "可溶性微针": "dissolving microneedle",
 "透明质酸": "hyaluronic acid",
 "人参皂苷化合物 K": "ginsenoside compound K",
 "季铵化壳聚糖": "quaternized chitosan",
 "成纤维细胞": "fibroblast",
 "人 VII 型胶原蛋白": "human type VII collagen",
 "胶原蛋白": "collagen",
 "胶原排列": "collagen organization",
 "炎症指标": "inflammatory readout",
 "过表达": "overexpressing",
 "脂质体摄取": "liposome uptake",
 "脂滴积聚": "lipid droplet accumulation",
 "蛋白表达": "protein expression",
 "痤疮皮肤杆菌": "Cutibacterium acnes",
 "细胞外基质重塑": "extracellular matrix remodeling",
 "大鼠痤疮模型": "rat acne model",
 "皮损面积缩小": "lesion area reduction",
 "成熟瘢痕": "mature scar",
 "重复给药安全性": "repeated dose safety",
 "摄取": "uptake",
 "血浆": "blood plasma",
 "血浆浓度": "plasma concentration",
 "血浆药物浓度": "plasma drug concentration",
 "最高血浆浓度": "maximum plasma concentration",
 "峰值血浆浓度": "peak plasma concentration",
 "致龋细菌": "cariogenic bacteria",
 "房水": "aqueous humor",
 "微针贴片": "microneedle patch",
 "纳米粒": "nanoparticle",
 "递送": "delivery",
 "药剂学": "pharmaceutics",
 "药物": "drug",
 "肿瘤": "tumor",
 "癌症": "cancer",
 "生物药剂学": "biopharmaceutics",
 "口服": "oral",
 "经皮给药": "transdermal drug delivery",
 "靶向": "targeted",
 "微球": "microsphere",
 "多肽": "peptide",
 "纳米粒子": "nanoparticle",
 "溶出度": "dissolution",
 "固体分散体": "solid dispersion",
 "蛋白质": "protein",
 "给药": "drug administration",
 "疫苗递送": "vaccine delivery",
 "综述": "review"
};
const termList=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
function englishQuery(input){
 let q=input.normalize('NFKC').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'');
 if(!/[\u3400-\u9fff]/.test(q))return q;
 for(const zh of termList)if(q.includes(zh))q=q.split(zh).join(' '+dictionary[zh]+' ');
 return q.trim().replace(/\s+/g,' ');
}
function endSearch(){
 online?.abort.abort();online=null;
 $('#queryStatus').hidden=true;$('#netNext').hidden=true;
 $('#queryOptions').hidden=true;
 $('#globalSubmit').setAttribute('aria-busy','false');
}
function displaySearch(){
 scopeLive();
 const s=online,bar=$('#queryStatus');
 if(!s)return;
 const busy=s.providers.some(x=>x.busy);
 const open=s.providers.some(x=>!x.done&&!x.failure);
 const failed=s.providers.some(x=>x.failure);
 const label=s.lab?' · 依据成员署名或 ORCID'+(s.lab.affiliation?'及机构':'')+'匹配，可能有同名或漏检':s.query!==s.raw?' · '+h(s.query):'';
 const count=s.ids.size;
 const source=s.providers.map(x=>{
  const txt=x.busy?'检索中':x.failure?'未完成':x.total==null?'待查询':('初检 '+Number(x.total).toLocaleString('zh-CN'));
  return `<span class="provider${x.failure?' failed':''}">${x.name} ${txt}</span>`;
 }).join('');
 const warnings=s.providers.filter(x=>x.warning).map(x=>x.warning.startsWith(x.name)?x.warning:x.name+' '+x.warning);
 if(/[\u3400-\u9fff]/.test(s.query))warnings.unshift('部分中文未匹配术语表，建议改用英文检索');
 bar.hidden=false;
 bar.innerHTML=`<div class="networkSummary"><strong>${s.lab?'课题组 · '+h(s.lab.name)+'　':''}已合并 ${count} 篇</strong>${source}<button type="button" data-action="netExit">${s.lab?'返回我的关注':'退出联网'}</button></div>
 <div class="netDesc">${h(s.from?s.from.slice(0,4)+' 至 '+s.to.slice(0,4):s.to===today?'全部年份':'截至 '+s.to.slice(0,4)+' 年')}${label} · 已加载论文按发表日期倒序，初检数含重复和未核对的记录。</div>
 ${warnings.length?`<div class="netDesc">${h(warnings.join('。'))}</div>`:''}
 ${failed?'<button class="netRetry" type="button" data-action="netRetry">重试未完成的数据库</button>':''}`;
 const more=$('#netNext');
 more.hidden=!busy&&!open&&!failed;
 more.disabled=busy;
 more.textContent=busy?'正在检索…':open?'联网检索更多结果 ↓':'重试未完成的数据库';
 $('#globalSubmit').setAttribute('aria-busy',String(busy));
}
function collectSearch(s,items,source){
 const old=new Map();
 for(const p of papers){
  if(p.doi)old.set('doi:'+p.doi.toLowerCase(),p);
  if(p.pmid)old.set('pmid:'+p.pmid,p);
 }
 const stamp=new Date().toISOString().replace(/\.\d+Z$/,'Z');
 for(const item of items){
  const doi=String(item.doi||'').toLowerCase(),pmid=String(item.pmid||'');
  if(!item.title||(!doi&&!pmid)||!/^\d{4}(-\d{2}){0,2}$/.test(item.date))continue;
  if(item.date>s.to||s.from&&item.date<s.from.slice(0,item.date.length))continue;
  let p=old.get('doi:'+doi)||old.get('pmid:'+pmid);
  if(!p){
   const id=doi?'doi:'+doi:'pmid:'+pmid;
   p=preparePaper({reports:[],authors:[],abstract:'',abstractZh:'',titleZh:'',note:'',topics:[],journal:'',...item,id,doi,pmid,
    firstSeen:formatTime(stamp).slice(0,10),firstSeenAt:stamp,remote:true,quick:false,
    sources:item.sources||[],discovery:item.discovery||[source],scope:'专题'});
   const hay=norm(p.title);
   if(!p.topics.length){
    const text=' '+hay.replace(/[^\p{L}\p{N}]+/gu,' ')+' ';
    p.topics=(feed.catalog?.topics||[]).filter(t=>t.terms.some(term=>{
     const word=norm(term).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
     return text.includes(' '+word+' ')||(!word.endsWith('s')&&text.includes(' '+word+'s '));
    })).map(t=>t.name);
   }

   applyReadingState(p);paperIndex.set(p,papers.length);papers.push(p);
  }else if(p.remote){
   p.doi=p.doi||doi;p.pmid=p.pmid||pmid;p.type=p.type||item.type||'';
   p.issns=groups([...(p.issns||[]),...(item.issns||[])]);
   p.jif=findMetric(p);
   p.sources=distinct([...p.sources,...(item.sources||[])]);
   p.discovery=groups([...p.discovery,source]);p.oaUrl=p.oaUrl||item.oaUrl;
   if(item.dateType==='在线发表'&&p.dateType!=='在线发表'){p.date=item.date;p.dateType=item.dateType}
   searchCache.delete(p);
  }
  if(doi)old.set('doi:'+doi,p);
  if(pmid)old.set('pmid:'+pmid,p);
  if(p.date<=s.to&&(!s.from||p.date>=s.from.slice(0,p.date.length)))s.ids.add(p.id);
 }
}
async function moreSearch(retry=false){
 const s=online;
 if(!s||s.providers.some(x=>x.busy))return;
 const batch=s.providers.filter(x=>!x.done&&(retry?x.failure:!x.failure));
 if(!batch.length)return;
 for(const x of batch){x.busy=true;x.failure=false}
 displaySearch();
 await Promise.all(batch.map(async x=>{
  const controller=new AbortController(),stop=()=>controller.abort();
  s.abort.signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,26000);
  try{
   const r=await x.load({query:s.query,journal:s.journal,from:s.from,to:s.to,cursor:x.cursor,signal:controller.signal});
   if(online!==s)return;
   collectSearch(s,r.items,x.name);
   if(s.lab&&!s.from&&s.to===today&&x.cursor==null){
    const state=labPages.get(s.lab.query);
    if(state){
     state.failed=false;state.warning=!!r.warning;state.page=Promise.resolve(r);
     state.ids=new Set(s.ids);labIds.clear();
     for(const lab of labPages.values())for(const id of lab.ids)labIds.add(id);
    }
   }
   x.total=r.total;x.warning=r.warning||'';x.cursor=r.next;x.done=r.next==null;
  }catch(e){if(online===s){x.failure=true;x.warning=/[\u3400-\u9fff]/.test(s.query)?'请换用英文关键词重试':e?.message?.includes('请')?e.message:'请稍后重试'}}
  finally{
   clearTimeout(timer);s.abort.signal.removeEventListener('abort',stop);x.busy=false;
   if(online===s){
    refresh(false,true);
   }
  }
 }));
}
function startSearch(selected=null){
 const lab=selected||(!search.value.trim()?online?.lab:null);
 const raw=search.value.trim(),journal=!lab&&f.journalLabel?{name:f.journalLabel,issn:f.issn,names:f.journals}:null;
 if(!raw&&!journal&&!lab){search.focus();tell('请输入关键词、作者或 DOI');return}
 const a=$('#yearFrom'),b=$('#yearTo');
 if(!a.reportValidity()||!b.reportValidity())return;
 if(a.value&&b.value&&Number(a.value)>Number(b.value)){tell('起始年不能晚于结束年');return}
 endSearch();
 const query=lab?lab.query:englishQuery(raw),from=a.value?a.value+'-01-01':'',to=b.value&&b.value<today.slice(0,4)?b.value+'-12-31':today;
 online={raw,query,from,to,journal,lab,abort:new AbortController(),ids:new Set(),providers:[
  {name:'PubMed',load:window.searchUmbrellaPubMed,cursor:null}
 ]};
 if(!lab)online.providers.push({name:'Crossref',load:window.searchUmbrellaCrossref,cursor:null});
 if(lab&&selected){
  const cache=labPages.get(lab.query);
  if(cache&&!cache.failed)online.providers[0].load=async options=>{
   if(options.cursor==null&&!cache.failed){
    const result=await cache.page;
    if(result)return result;
   }
   return window.searchUmbrellaPubMed(options);
  };
 }
 f=clean();if(journal){f.journalLabel=journal.name;f.issn=journal.issn;f.journals=journal.names}
 f.search=raw;view='all';mode='date';month='';week='';rangeAnchor='';weekly=false;monthly=false;yearly=false;clearReview();
 const alternatives=groups([raw,query]).map(q=>norm(q).split(/\s+/).filter(Boolean));
 if(!lab)for(const p of papers)if((!journal||journal.names.includes(p.journal))&&(!p.remote||saved.has(p.id))&&p.date<=to&&(!from||p.date>=from.slice(0,p.date.length))&&(!raw||alternatives.some(words=>words.every(t=>corpus(p).includes(t)))))online.ids.add(p.id);
 $('#queryOptions').hidden=false;
 search.blur();moreSearch();refresh(false);
 window.scrollTo(0,0);
}
const search=$('#search');
for(const field of [$('#yearFrom'),$('#yearTo')]){
 field.max=today.slice(0,4);
 field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();startSearch()}});
}
search.addEventListener('focus',()=>{$('#queryOptions').hidden=view==='saved';if(window.scrollY>80)window.scrollTo(0,0)});
document.addEventListener('click',e=>{
 if(!online&&!f.search&&!e.target.closest('.searchbox,#queryOptions'))$('#queryOptions').hidden=true;
});
search.addEventListener('input',()=>{
 endSearch();f.search=search.value.trim();$('#queryOptions').hidden=!f.search;refresh(true)
});
search.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'){e.preventDefault();if(view==='saved')search.blur();else startSearch()}
 else if(e.key==='Escape'){e.preventDefault();endSearch();search.value='';f.search='';search.blur();refresh(true)}
});
$('#globalSubmit').onclick=()=>startSearch();
$('#netNext').onclick=()=>moreSearch(!online?.providers.some(x=>!x.done&&!x.failure));
function placeholder(){search.placeholder=view==='saved'?'搜索收藏、文件夹或笔记':window.innerWidth<=365?'关键词、作者或 DOI':window.innerWidth<570?'关键词、作者、期刊或 DOI':'搜索中英文关键词、作者、期刊或 DOI'}
placeholder();window.addEventListener('resize',placeholder);
document.addEventListener('keydown',e=>{
 if(document.body.dataset.page==='about'||modal.open||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.matches('input,textarea,select,[contenteditable]'))return;
 const k=e.key.toLowerCase();
 if(k==='/'){e.preventDefault();const field=view==='journals'?$('#journalSearch'):search;field?.focus();field?.select();return}
 if(view==='journals')return;
 const current=e.target.closest('.paper'),i=current?Number(current.dataset.i):-1;
 if(k==='j'||k==='k'){
  const list=$$('.paper').filter(el=>!el.closest('.dayBody[hidden],.dayBody[inert]'));
  let index=list.indexOf(current);
  if(index<0)index=Math.max(0,list.findIndex(el=>el.getBoundingClientRect().bottom>$('.toolbar').getBoundingClientRect().bottom+24));
  else index+=k==='j'?1:-1;
  if(k==='j'&&index>=list.length&&page<pageCount()){e.preventDefault();changePage(page+1,'first');return}
  if(k==='k'&&(!list.length||index<0)&&page>1){e.preventDefault();changePage(page-1,'last');return}
  const item=list[Math.min(list.length-1,Math.max(0,index))];
  if(item){item.focus({preventScroll:true});item.scrollIntoView({block:'nearest',behavior:reduced()?'instant':'smooth'})}
 }else if(i>=0){
  if(k==='s'||k==='r'){e.preventDefault();if(!e.repeat)mark(i,k==='s')}
  else if(k==='enter'&&e.target===current){e.preventDefault();expand(i)}
 }
});
let scheduled=false;
function progress(){
 const max=document.documentElement.scrollHeight-innerHeight;
 $('#progress').style.transform=`scaleX(${max>0?Math.min(1,Math.max(0,scrollY/max)):0})`;
 $('#top').hidden=document.body.dataset.page==='about'||scrollY<560;scheduled=false;
}
window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(progress)}},{passive:true});
main.classList.add('in');setTimeout(()=>main.classList.remove('in'),720);
$('#editFollows').title='管理课题组、方向和关键词';
updateLabs();refresh();progress();
if(prefs.unreviewedMT===true&&auto&&papers.some(p=>p.abstractOriginalOnly!==true&&!p.titleHold&&!p.titleZh))checkTranslator();




function setupWordmark(){
 const trigger=$('#wordmark');
 if(!trigger||typeof trigger.animate!=='function')return;
 const glyphs=[...trigger.querySelectorAll('.nameGlyph')],rule=trigger.querySelector('.nameRule');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let effects=[];
 const stop=()=>{effects.forEach(a=>a.cancel());effects=[];trigger.removeAttribute('data-playing')};
 function play(manual=false){
  stop();
  if(reduced()||document.hidden){if(manual&&reduced())tell('动效已关闭');return}
  const ease='cubic-bezier(.22,.65,.32,1)';
  const ink=getComputedStyle(trigger).color,accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||ink;
  trigger.dataset.playing='true';
  effects=glyphs.map((el,i)=>el.animate([
   {clipPath:'inset(0 100% 0 0)',transform:'translateY(3px)',opacity:.48,color:accent},
   {clipPath:'inset(0 12% 0 0)',transform:'translateY(0)',opacity:1,color:ink,offset:.60},
   {clipPath:'inset(0 -2% 0 0)',transform:'translateY(0)',opacity:1,color:ink}
  ],{duration:508,delay:i*64,fill:'backwards',easing:ease}));
  effects.push(rule.animate([
   {transform:'translateX(0) scaleX(.04)',opacity:0},
   {transform:'translateX(0) scaleX(.44)',opacity:1,offset:.20},
   {transform:'translateX(.6%) scaleX(.98)',opacity:.83,offset:.53},
   {transform:'translateX(95%) scaleX(.05)',opacity:0}
  ],{duration:770,delay:45,easing:ease}));
  effects[effects.length-1].onfinish=()=>{effects=[];trigger.removeAttribute('data-playing')};
 }
 trigger.addEventListener('click',()=>play(true));
 new MutationObserver(()=>{if(reduced())stop()}).observe(document.documentElement,{attributeFilter:['data-motion']});
 motion.addEventListener?.('change',()=>{if(reduced())stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&effects.length&&!modal.open)stop()});
 play();
}
setupWordmark();


matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',stopInterfaceMotion);


function indexTimeCoverage(){
 const dates=papers.map(p=>p.date).filter(v=>{
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const [y,m,d]=v.split('-').map(Number);
  return y>=1500&&m>=1&&m<=12&&d>=1&&d<=new Date(Date.UTC(y,m,0)).getUTCDate();
 }).sort();
 const scope=feed.mode==='seed'?'当前样本':'当前索引';
 if(!dates.length)return scope+'暂无可按完整发表日期排列的记录，不代表没有相关论文。';
 const newest=dates[dates.length-1];
 return scope+'的发表日期跨度为 '+ (dates[0]===newest?dates[0]:dates[0]+' 至 '+newest)+'。这里只表示已收录记录的日期跨度，不表示期间查全。';
}
function timeGuide(){
 openPanel('时间说明',[
  '<dl class="timeQuick">',
  '<div><dt>追新，选「最近更新」</dt><dd>按本站第一次收录的北京时间排序。昨天发表、今天才入库的论文也会出现在今天。</dd></div>',
  '<div><dt>查发表先后，选「最新发表」</dt><dd>优先按在线发表日期排列。标为「刊期」时，日期来自期刊卷期，实际上线可能更早。</dd></div>',
  '<div><dt>为什么只有收录时间精确到分钟？</dt><dd>本站记录了入库时刻。只有出版社提供可核对的首发时刻和时区，才会另外显示「上线」时分。所有时分均按北京时间显示。</dd></div>',
  '</dl><p class="timeSpan">'+h(indexTimeCoverage())+'</p>',
  '<a href="#about-time" class="timeMore">了解回查、补录与早期日期 <span aria-hidden="true">↗</span></a>'
 ].join(''));
}


function setupAboutView(){
 const about=$('#about'),home=$('#readerHome'),headReturn=$('#aboutReturn');
 if(!about||!home||!headReturn)return;
 const homeTitle=document.title;
 const isDetails=()=>location.hash==='#about-time';
 const isAbout=()=>location.hash==='#about'||isDetails();
 let inAbout=false,lastY=0,lastFocus=null;
 const alignAbout=()=>{
  const title=isDetails()?$('#aboutTimeTitle'):$('#aboutTitle');
  if(isDetails())$('#about-time').scrollIntoView({block:'start',behavior:'instant'});
  else window.scrollTo({top:0,behavior:'instant'});
  title.focus({preventScroll:true});
 };
 const sync=()=>{
  const visible=isAbout();
  if(inAbout===visible){if(visible)alignAbout();return}
  inAbout=visible;
  document.body.dataset.page=visible?'about':'reader';
  if(visible){
   lastY=window.scrollY;
   if(home.contains(document.activeElement))lastFocus=document.activeElement;
   if(modal.open)closePanel();
   home.hidden=true;about.hidden=false;headReturn.hidden=false;
   document.title='关于安布雷拉 · Coffee401';
   $('#top').hidden=true;
   alignAbout();
   requestAnimationFrame(()=>{if(inAbout)alignAbout()});
  }else{
   about.hidden=true;home.hidden=false;headReturn.hidden=true;
   document.title=homeTitle;
   requestAnimationFrame(()=>{
    if(inAbout)return;
    window.scrollTo({top:lastY,behavior:'instant'});
    const focus=lastFocus&&home.contains(lastFocus)?lastFocus:$('#feed');
    focus?.focus({preventScroll:true});
    progress();
   });
  }
 };
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href="#about"],a[href="#about-time"]');
  if(a&&!inAbout&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
   lastFocus=a.hash==='#about-time'?$('#timeInfo'):a;
  }
 });
 window.addEventListener('hashchange',sync);
 const confirmFocus=()=>{
  if(inAbout&&(!about.contains(document.activeElement)||document.activeElement===about||
    (isDetails()&&document.activeElement===$('#about-time'))))alignAbout();
 };
 if(document.readyState!=='complete')window.addEventListener('load',()=>requestAnimationFrame(confirmFocus),{once:true});
 const coverage=$('#aboutTimeCount');
 if(coverage)coverage.textContent=indexTimeCoverage();
 sync();
 requestAnimationFrame(confirmFocus);
}
setupAboutView();




})();

