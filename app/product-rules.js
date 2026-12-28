/* Dated research snapshot. Numeric scheme rules stay independent of illustrative returns. */
(function(root){
  'use strict';
  const ppf=typeof module!=='undefined'?require('./rules'):root.LAKSHYA_PPF;
  const rules={
    reviewed:'2026-12-28',
    nps:{
      label:'All Citizen Tier I · common scheme',minimum:500,annualMinimum:1000,tier2Opening:1000,tier2Minimum:250,
      years:15,exitAge:60,normalFull:800000,specialUpper:1200000,specialCash:600000,specialYears:6,
      earlyFull:500000,normalFraction:.8,earlyFraction:.2,
      source:'https://pfrda.org.in/en/schemes/national-pension-system/nps-for-all-citizen-models',
      exits:'https://npstrust.org.in/normal-exit',
      minimumSource:'https://npstrust.org.in/sites/default/files/inline-images/05-All-Citz-Mdl-Faq.pdf#page=7'
    },
    vatsalya:{
      effective:'2026-02-23',minimum:250,majority:18,wait:3,partial:.25,fullBelow:800000,exitFraction:.8,
      source:'https://npstrust.org.in/sites/default/files/circulars-documents/NPSVatsalyaSchemeGuidelines2025.pdf#page=10',
      notice:'https://pfrda.org.in/documents/33652/153574/Circular%2BNPS%2BVatsalya%2BScheme%2BGuidelines%2B2025%2Beffective%2Bfrom%2B23rd%2BFeb%2B2026.pdf'
    },
    ppf:{...ppf,source:'https://www.nsiindia.gov.in/writereaddata/SchemeRules/PublicProvidentFundSchemeRule.pdf',
      waitAfterOpeningYear:5,lookback:4,partial:.5},
    ssy:{schemeYear:2019,underAge:10,openingMin:250,increment:50,annualMax:150000,depositYears:15,
      maturity:21,educationAge:18,partial:.5,interestCutoff:5,
      source:'https://www.nsiindia.gov.in/writereaddata/SchemeRules/SukanyaSamriddhiAccountSchemeRule.pdf'}
  };
  for(const value of Object.values(rules))Object.freeze(value);
  Object.freeze(rules);
  if(typeof module!=='undefined')module.exports=rules;
  else root.LakshyaProductRules=rules;
})(globalThis);