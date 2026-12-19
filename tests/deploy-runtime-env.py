"""Verify the exact embedded recovery code without accessing real containers."""
import contextlib
import copy
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

source = (Path(__file__).resolve().parents[1] / 'casaos/deploy-safe.sh').read_text(encoding='utf-8')
code = source.split("<<'PY_RUNTIME'\n", 1)[1].split('\nPY_RUNTIME', 1)[0]
fixtures = [
    {'Config': {'Labels': {'com.docker.compose.project':'ops-report', 'com.docker.compose.service':'mysql'}, 'Env': ['MYSQL_ROOT_PASSWORD=root$pass=with spaces', 'MYSQL_USER=ops', 'MYSQL_PASSWORD=existing-pass', 'MYSQL_DATABASE=ops_report']}},
    {'Config': {'Labels': {'com.docker.compose.project':'ops-report', 'com.docker.compose.service':'ops-report'}, 'Env': ['OPS_DB_DRIVER=mysql','OPS_MYSQL_USER=ops','OPS_MYSQL_PASSWORD=existing-pass','OPS_MYSQL_HOST=127.0.0.1','OPS_MYSQL_PORT=3307','OPS_MYSQL_DATABASE=ops_report']}},
]

class RecoveryTests(unittest.TestCase):
    def run_code(self, data=None, docker_error=None):
        output = io.StringIO()
        with patch.dict(os.environ, {'PATH':'/usr/bin','LLM_MODEL':'existing-ai-model'}, clear=True), \
             patch.object(sys, 'argv', ['-', '/tmp/deploy-safe.sh']), \
             patch.object(subprocess, 'check_output', return_value=json.dumps(data if data is not None else fixtures).encode(), side_effect=docker_error), \
             patch.object(os, 'execve') as execute, contextlib.redirect_stdout(output):
            exec(compile(code, 'deploy-safe.sh', 'exec'), {})
            return execute, output.getvalue()

    def test_existing_passwords_are_forwarded_without_printing_or_replacing_files(self):
        execute, output = self.run_code()
        executable, args, environment = execute.call_args.args
        self.assertEqual(executable, '/bin/bash')
        self.assertEqual(environment['MYSQL_ROOT_PASSWORD'], 'root$pass=with spaces')
        self.assertEqual(environment['MYSQL_PASSWORD'], 'existing-pass')
        self.assertEqual(environment['MYSQL_USER'], 'ops')
        self.assertEqual(environment['LLM_MODEL'], 'existing-ai-model')
        self.assertEqual(environment['OPS_DEPLOY_MYSQL_ENV_READY'], '1')
        self.assertNotIn('existing-pass', output)
        self.assertNotIn('root$pass', output)

    def test_missing_password_stops_without_generating_a_replacement(self):
        data = copy.deepcopy(fixtures)
        data[0]['Config']['Env'] = [value for value in data[0]['Config']['Env'] if not value.startswith('MYSQL_ROOT_PASSWORD=')]
        with self.assertRaisesRegex(SystemExit, 'MYSQL_ROOT_PASSWORD'):
            self.run_code(data)

    def test_wrong_project_is_rejected(self):
        data = copy.deepcopy(fixtures)
        data[0]['Config']['Labels']['com.docker.compose.project'] = 'other'
        with self.assertRaisesRegex(SystemExit, 'project ops-report'):
            self.run_code(data)

    def test_missing_container_is_reported_without_a_traceback_or_secret(self):
        with self.assertRaisesRegex(SystemExit, 'Tidak dapat membaca konfigurasi'):
            self.run_code(docker_error=subprocess.CalledProcessError(1, ['docker', 'inspect']))

    def test_existing_driver_or_address_must_not_change(self):
        data = copy.deepcopy(fixtures)
        data[1]['Config']['Env'].append('OPS_DB_DRIVER=sqlite')
        with self.assertRaisesRegex(SystemExit, 'driver MySQL'):
            self.run_code(data)
        data = copy.deepcopy(fixtures)
        data[1]['Config']['Env'].append('OPS_MYSQL_HOST=another-database')
        with self.assertRaisesRegex(SystemExit, 'Alamat MySQL'):
            self.run_code(data)

if __name__ == '__main__':
    unittest.main()
