"""Create the configured development Blob container or initialize local storage."""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from portfolio_services import get_services


def main():
    connection = os.getenv('AZURE_STORAGE_CONNECTION_STRING')
    if connection:
        from azure.core.exceptions import ResourceExistsError
        from azure.storage.blob import BlobServiceClient
        container = BlobServiceClient.from_connection_string(connection).get_container_client(
            os.getenv('AZURE_STORAGE_CONTAINER', 'fundlabs'),
        )
        try:
            container.create_container()
        except ResourceExistsError:
            pass
    services = get_services()
    services.objects.read('health')
    print(f'Storage ready: {type(services.objects).__name__}')


if __name__ == '__main__':
    main()
