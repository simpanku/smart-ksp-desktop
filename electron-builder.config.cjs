const CHANNELS = {
  production: {
    name: 'simpanku',
    productName: 'SimpanKu',
    appId: 'id.simpanku.desktop',
    icon: 'assets/icon.ico',
    publish: { provider: 'github', owner: 'simpanku', repo: 'smart-ksp-desktop', releaseType: 'release' }
  },
  testing: {
    // Not `simpanku-…`: the production installer stops every program whose folder starts with its own folder name.
    name: 'testing-simpanku',
    productName: 'SimpanKu Testing',
    appId: 'id.simpanku.desktop.testing',
    icon: 'assets/icon-testing.ico',
    publish: null
  }
}

const channel = CHANNELS[process.env.SIMPANKU_CHANNEL]
if (!channel) throw new Error('SIMPANKU_CHANNEL harus "production" atau "testing".')

module.exports = {
  appId: channel.appId,
  productName: channel.productName,
  // The install folder, the user data folder, the instance lock and the updater cache all follow `name`:
  // without a different one, the two channels overwrite each other on the same PC.
  extraMetadata: { name: channel.name, productName: channel.productName },
  directories: { buildResources: 'assets' },
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true
  },
  files: ['src/**', 'assets/test-*.pdf', 'package.json'],
  asarUnpack: ['node_modules/pdf-to-printer/**'],
  extraFiles: ['THIRD-PARTY-NOTICES.md', { from: 'licenses', to: 'licenses' }],
  win: { icon: channel.icon, target: [{ target: 'nsis', arch: ['x64'] }] },
  nsis: {
    oneClick: true,
    perMachine: false,
    artifactName: channel.name === 'simpanku' ? 'SimpanKu-Setup-${version}.${ext}' : 'SimpanKu-Testing-Setup-${version}.${ext}'
  },
  publish: channel.publish
}
