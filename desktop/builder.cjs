// Keep the asset name used by beta 3–8. Versioning lives in the GitHub release URL.
const {version}=require('./package.json')
const signed=!!process.env.WIN_CSC_LINK
if(!signed)delete process.env.WIN_CSC_LINK
if(signed&&!process.env.PALM_PUBLISHER)throw Error('Defina PALM_PUBLISHER como o titular do certificado')
module.exports={
  appId:'org.palmtree.desktop',productName:'Palm Tree',electronVersion:'45.8.3',
  directories:{output:'../dist-packages/windows'},
  files:['main.cjs','vault.cjs','updates.cjs','windows-update.cjs','preload.cjs','web/**/*','palm.png'],
  npmRebuild:false,asar:true,asarUnpack:['vault.cjs'],forceCodeSigning:signed,
  publish:{provider:'generic',url:'https://github.com/nycolasrc/palm-tree/releases/download/v'+version+'/',channel:'latest',useMultipleRangeRequest:false},
  win:{target:['nsis'],icon:'palm.ico',...(signed?{publisherName:process.env.PALM_PUBLISHER}:{})},
  fileAssociations:[{ext:'palmtree',name:'Palm Tree',description:'Palm Tree'}],
  nsis:{oneClick:false,perMachine:false,allowElevation:false,allowToChangeInstallationDirectory:false,
    include:'migration.nsh',artifactName:'PalmTree-Setup-x64.exe',differentialPackage:true,
    deleteAppDataOnUninstall:false,createDesktopShortcut:'always',runAfterFinish:true}
}
