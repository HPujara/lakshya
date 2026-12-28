// Research assumption set. Keep dated rules separate from chosen future rates.
(function(root){
  const ppf=Object.freeze({
    reference:'Public Provident Fund Scheme, 2019, §§ 4, 5, 7, 11 and 12',
    source:'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=169',
    reviewed:'2026-12-28', annualMin:500,annualMax:150000,openingMin:500,increment:50,
    fullYearsAfterOpening:15,extensionYears:5,interestCutoff:5
  });
  if(typeof module!=='undefined')module.exports=ppf;
  else root.LAKSHYA_PPF=ppf;
})(globalThis);