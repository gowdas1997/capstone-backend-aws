const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

async function loadSecrets() {
  const client = new SecretsManagerClient({
    region: 'ap-south-1'
  });

  const response = await client.send(
    new GetSecretValueCommand({
      SecretId: 'prod/capstone/secret'
    })
  );

  const secrets = JSON.parse(response.SecretString);

  for (const key in secrets) {
    process.env[key] = secrets[key];
  }

  console.log('[Capstone] Secrets loaded successfully');
}

module.exports = loadSecrets;
